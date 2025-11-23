import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Dimensions,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import Svg, { Circle, Polyline, Line, Text as SvgText } from 'react-native-svg';
import RNFS from 'react-native-fs';
import { Wind, Play, Pause, Trash2, Settings, BarChart2, Download, AlertTriangle, Plus, Minus, ZoomIn, ZoomOut } from 'lucide-react-native';
import SQLite from 'react-native-sqlite-storage';
import { getDBConnection, createTable, saveRecord, getRecords, deleteOldRecords, clearDatabase } from './services/Database';

// --- Компоненти ---
const SpeedGauge = ({ value, threshold }: { value: number; threshold: number }) => {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const max = 30;
  const progress = Math.min(value / max, 1);
  const strokeDashoffset = circumference - progress * circumference;
  const isCritical = value >= threshold;

  return (
    <View style={{ alignItems: 'center', marginVertical: 20 }}>
      <Svg height="160" width="160" viewBox="0 0 160 160">
        <Circle cx="80" cy="80" r={radius} stroke="#e5e7eb" strokeWidth="12" fill="transparent" />
        <Circle
          cx="80" cy="80" r={radius}
          stroke={isCritical ? "#ef4444" : "#3b82f6"}
          strokeWidth="12"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          rotation="-90"
          origin="80, 80"
        />
      </Svg>
      <View style={{ position: 'absolute', top: 60, alignItems: 'center' }}>
        <Text style={{ fontSize: 32, fontWeight: 'bold', color: isCritical ? '#ef4444' : '#3b82f6' }}>{value.toFixed(1)}</Text>
        <Text style={{ color: '#6b7280', fontSize: 12 }}>м/с</Text>
      </View>
    </View>
  );
};

const HistoryChart = ({ data, hours }: { data: any[]; hours: number }) => {
  const [zoom, setZoom] = useState(1);
  const screenWidth = Dimensions.get('window').width - 60; // Базова ширина
  const width = screenWidth * zoom;
  const height = 200;
  const padding = 20;
  
  const cutoff = Date.now() - hours * 60 * 60 * 1000;
  const chartData = data.filter((d) => d.timestamp > cutoff);

  if (chartData.length < 2) return (
    <View style={{ height: 200, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 12 }}>
        <Text style={{color:'#94a3b8'}}>Очікування даних...</Text>
    </View>
  );

  const values = chartData.map(d => d.value);
  const maxVal = Math.max(...values, 10);
  const minValData = Math.min(...values);
  const maxValData = Math.max(...values);
  const avgVal = values.reduce((a, b) => a + b, 0) / values.length;

  const minTime = chartData[0].timestamp;
  const maxTime = chartData[chartData.length - 1].timestamp;
  const timeRange = maxTime - minTime || 1;

  const points = chartData.map((d) => {
      const x = padding + ((d.timestamp - minTime) / timeRange) * (width - 2 * padding);
      const y = height - padding - (d.value / maxVal) * (height - 2 * padding);
      return `${x},${y}`;
    }).join(' ');

  const getY = (val: number) => height - padding - (val / maxVal) * (height - 2 * padding);

  return (
    <View style={{backgroundColor: '#fff', borderRadius: 12, padding: 10}}>
      <View style={{flexDirection: 'row', justifyContent:'flex-end', alignItems:'center', marginBottom: 5, gap: 10}}>
          <TouchableOpacity onPress={() => setZoom(Math.max(1, zoom - 0.5))} style={styles.zoomBtn}><ZoomOut size={20} color="#64748b"/></TouchableOpacity>
          <Text style={{color:'#64748b', fontSize:12, minWidth: 30, textAlign:'center'}}>{zoom}x</Text>
          <TouchableOpacity onPress={() => setZoom(Math.min(5, zoom + 0.5))} style={styles.zoomBtn}><ZoomIn size={20} color="#64748b"/></TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true} style={{marginBottom: 5}}>
        <View>
            <Svg width={width} height={height} style={{ backgroundColor: '#f8fafc', borderRadius: 12 }}>
                {/* Grid */}
                <Line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#cbd5e1" />
                <Line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="#cbd5e1" />
                
                {/* Avg Line (Green) */}
                <Line x1={padding} y1={getY(avgVal)} x2={width - padding} y2={getY(avgVal)} stroke="#10b981" strokeDasharray="5, 5" opacity="0.7" />
                <SvgText x={width - padding - 40} y={getY(avgVal) - 5} fill="#10b981" fontSize="10">Avg: {avgVal.toFixed(1)}</SvgText>
                
                {/* Max Line (Red) */}
                <Line x1={padding} y1={getY(maxValData)} x2={width - padding} y2={getY(maxValData)} stroke="#ef4444" strokeDasharray="5, 5" opacity="0.7" />
                <SvgText x={padding + 5} y={getY(maxValData) - 5} fill="#ef4444" fontSize="10">Max: {maxValData.toFixed(1)}</SvgText>

                {/* Min Line (Blue) */}
                <Line x1={padding} y1={getY(minValData)} x2={width - padding} y2={getY(minValData)} stroke="#3b82f6" strokeDasharray="5, 5" opacity="0.7" />
                <SvgText x={padding + 5} y={getY(minValData) + 12} fill="#3b82f6" fontSize="10">Min: {minValData.toFixed(1)}</SvgText>

                {/* Main Chart */}
                <Polyline points={points} fill="none" stroke="#3b82f6" strokeWidth="2" />
            </Svg>
        </View>
      </ScrollView>
      
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
        <Text style={{ fontSize: 10, color: '#64748b' }}>{new Date(minTime).toLocaleTimeString()}</Text>
        <Text style={{ fontSize: 10, color: '#64748b' }}>{new Date(maxTime).toLocaleTimeString()}</Text>
      </View>
    </View>
  );
};

// --- MAIN APP ---
export default function App() {
  const [db, setDb] = useState<SQLite.SQLiteDatabase | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const speedRef = useRef(0); 
  const [records, setRecords] = useState<any[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [intervalSec, setIntervalSec] = useState(2);
  const [threshold, setThreshold] = useState(15);
  const [chartHours, setChartHours] = useState(1);

  useEffect(() => {
    const initDB = async () => {
      try {
        const dbInstance = await getDBConnection();
        await createTable(dbInstance);
        setDb(dbInstance);
        loadData(dbInstance);
      } catch (error) { console.error("DB Error", error); }
    };
    initDB();
  }, []);

  const loadData = async (database = db) => {
    if (database) {
      const data = await getRecords(database);
      setRecords(data);
    }
  };

  // Stats Calculation
  const stats = useMemo(() => {
    if (!records.length) return { min: 0, max: 0, avg: 0, count: 0 };
    const values = records.map(r => r.value);
    return {
      min: Math.min(...values),
      max: Math.max(...values),
      avg: values.reduce((a, b) => a + b, 0) / values.length,
      count: values.length
    };
  }, [records]);

  useEffect(() => {
    const timer = setInterval(() => {
      const base = 10;
      const gust = (Math.random() - 0.5) * 15;
      let speed = Math.abs(base + gust);
      if (speed > 30) speed = 30;
      setCurrentSpeed(speed);
      speedRef.current = speed;
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let recordTimer: any;
    if (isRecording && db) {
      saveRecord(db, speedRef.current, 'periodic').then(() => loadData());
      recordTimer = setInterval(async () => {
        await saveRecord(db, speedRef.current, 'periodic');
        loadData(); 
      }, intervalSec * 1000);
    }
    return () => clearInterval(recordTimer);
  }, [isRecording, intervalSec, db]); 

  useEffect(() => {
    if (!db) return;
    const cleanTimer = setInterval(async () => {
      await deleteOldRecords(db, 24);
    }, 60000 * 5);
    return () => clearInterval(cleanTimer);
  }, [db]);

  const exportCSV = async () => {
    try {
      const header = "ID,Timestamp,Value(m/s),Type\n";
      const rows = records.map(r => `${r.id},${new Date(r.timestamp).toISOString()},${r.value.toFixed(2)},${r.type}`).join("\n");
      const fileName = `wind_data_${Date.now()}.csv`; // Унікальне ім'я
      const path = Platform.OS === 'android' 
        ? RNFS.ExternalDirectoryPath + `/${fileName}` 
        : RNFS.DocumentDirectoryPath + `/${fileName}`;
      await RNFS.writeFile(path, header + rows, 'utf8');
      Alert.alert("Експорт успішний", `Файл збережено:\n${path}`);
    } catch (e) { console.error(e); Alert.alert("Помилка", "Не вдалося зберегти файл."); }
  };

  const handleClearDB = async () => {
    Alert.alert("Очищення", "Видалити всю історію?", [
      { text: "Ні", style: "cancel" },
      { text: "Так", onPress: async () => { if(db) { await clearDatabase(db); loadData(); } } }
    ]);
  };

  // UI Renderers
  const renderHome = () => (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Поточна швидкість</Text>
            {currentSpeed > threshold && <View style={styles.alertBadge}><AlertTriangle color="#fff" size={14}/><Text style={styles.alertText}>УВАГА</Text></View>}
        </View>
        <SpeedGauge value={currentSpeed} threshold={threshold} />
      </View>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
           <Text style={styles.cardTitle}>Динаміка</Text>
           <View style={{flexDirection:'row', gap:5}}>
             <TouchableOpacity onPress={() => setChartHours(1)} style={[styles.pill, chartHours===1 && styles.pillActive]}><Text style={chartHours===1 ? styles.textWhite: styles.textGray}>1г</Text></TouchableOpacity>
             <TouchableOpacity onPress={() => setChartHours(24)} style={[styles.pill, chartHours===24 && styles.pillActive]}><Text style={chartHours===24 ? styles.textWhite: styles.textGray}>24г</Text></TouchableOpacity>
           </View>
        </View>
        <HistoryChart data={records} hours={chartHours} />
      </View>
      <TouchableOpacity style={[styles.mainBtn, isRecording ? styles.btnRed : styles.btnGreen]} onPress={() => setIsRecording(!isRecording)}>
        {isRecording ? <Pause color="#fff" fill="#fff"/> : <Play color="#fff" fill="#fff"/>}
        <Text style={styles.mainBtnText}>{isRecording ? "Зупинити запис" : "Почати запис"}</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStats = () => (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Загальна статистика</Text>
        
        <View style={styles.statRow}>
          <Text style={styles.textGray}>Всього записів:</Text>
          <Text style={styles.textBold}>{stats.count}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.textGray}>Середнє значення:</Text>
          <Text style={[styles.textBold, {color:'#2563eb'}]}>{stats.avg.toFixed(2)} м/с</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.textGray}>Мінімум:</Text>
          <Text style={[styles.textBold, {color:'#10b981'}]}>{stats.min.toFixed(2)} м/с</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.textGray}>Максимум:</Text>
          <Text style={[styles.textBold, {color:'#ef4444'}]}>{stats.max.toFixed(2)} м/с</Text>
        </View>
      </View>
      <TouchableOpacity style={styles.actionBtn} onPress={exportCSV}>
        <Download color="#fff" size={20}/>
        <Text style={styles.textWhite}>Експорт в CSV</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.actionBtn, styles.btnOutline]} onPress={handleClearDB}>
        <Trash2 color="#ef4444" size={20}/>
        <Text style={{color:'#ef4444', fontWeight:'600'}}>Очистити базу даних</Text>
      </TouchableOpacity>
    </View>
  );

  const renderSettings = () => (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Налаштування</Text>
        <View style={styles.settingItem}>
           <View>
             <Text style={styles.settingLabel}>Інтервал запису</Text>
             <Text style={styles.settingSubLabel}>Сек. між записами</Text>
           </View>
           <View style={styles.controlGroup}>
             <TouchableOpacity onPress={() => setIntervalSec(Math.max(1, intervalSec - 1))} style={styles.roundBtn}><Minus size={16} color="#000"/></TouchableOpacity>
             <Text style={styles.controlValue}>{intervalSec}с</Text>
             <TouchableOpacity onPress={() => setIntervalSec(intervalSec + 1)} style={styles.roundBtn}><Plus size={16} color="#000"/></TouchableOpacity>
           </View>
        </View>
        <View style={styles.settingItem}>
           <View>
             <Text style={styles.settingLabel}>Поріг тривоги</Text>
             <Text style={styles.settingSubLabel}>Критична швидкість (м/с)</Text>
           </View>
           <View style={styles.controlGroup}>
             <TouchableOpacity onPress={() => setThreshold(Math.max(5, threshold - 1))} style={styles.roundBtn}><Minus size={16} color="#000"/></TouchableOpacity>
             <Text style={[styles.controlValue, {color:'#ef4444'}]}>{threshold}</Text>
             <TouchableOpacity onPress={() => setThreshold(threshold + 1)} style={styles.roundBtn}><Plus size={16} color="#000"/></TouchableOpacity>
           </View>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f1f5f9' }}>
      <StatusBar barStyle="light-content" backgroundColor="#2563eb" />
      <View style={styles.header}>
        <Wind color="#fff" size={24} />
        <Text style={styles.headerTitle}>Anemometer Pro</Text>
      </View>
      <ScrollView style={{ flex: 1 }}>
        {activeTab === 'home' && renderHome()}
        {activeTab === 'stats' && renderStats()}
        {activeTab === 'settings' && renderSettings()}
      </ScrollView>
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('home')}>
          <Wind color={activeTab === 'home' ? '#2563eb' : '#94a3b8'} />
          <Text style={[styles.tabText, activeTab === 'home' && styles.textBlue]}>Головна</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('stats')}>
          <BarChart2 color={activeTab === 'stats' ? '#2563eb' : '#94a3b8'} />
          <Text style={[styles.tabText, activeTab === 'stats' && styles.textBlue]}>Звіти</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('settings')}>
          <Settings color={activeTab === 'settings' ? '#2563eb' : '#94a3b8'} />
          <Text style={[styles.tabText, activeTab === 'settings' && styles.textBlue]}>Опції</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  header: { backgroundColor: '#2563eb', padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  mainBtn: { flexDirection: 'row', padding: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center', gap: 8, elevation: 3 },
  btnGreen: { backgroundColor: '#10b981' },
  btnRed: { backgroundColor: '#ef4444' },
  mainBtnText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  actionBtn: { backgroundColor: '#2563eb', padding: 16, borderRadius: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 10 },
  btnOutline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#ef4444' },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#e2e8f0', paddingVertical: 8 },
  tabItem: { flex: 1, alignItems: 'center', gap: 4 },
  tabText: { fontSize: 12, color: '#94a3b8' },
  textBlue: { color: '#2563eb', fontWeight: '600' },
  textWhite: { color: '#fff', fontWeight: '600' },
  textGray: { color: '#64748b' },
  textBold: { fontWeight: '700', fontSize: 16, color:'#334155' },
  alertBadge: { flexDirection:'row', backgroundColor:'#ef4444', paddingHorizontal:8, paddingVertical:4, borderRadius:12, gap:4, alignItems:'center' },
  alertText: { color:'#fff', fontSize:10, fontWeight:'bold' },
  pill: { paddingHorizontal:12, paddingVertical:6, borderRadius:20, backgroundColor:'#f1f5f9' },
  pillActive: { backgroundColor:'#2563eb' },
  statRow: { flexDirection:'row', justifyContent:'space-between', paddingVertical:12, borderBottomWidth:1, borderColor:'#f1f5f9' },
  settingItem: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingVertical: 16, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  settingLabel: { fontSize: 16, fontWeight: '600', color: '#334155' },
  settingSubLabel: { fontSize: 12, color: '#94a3b8' },
  controlGroup: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#f8fafc', padding: 4, borderRadius: 12 },
  controlValue: { fontSize: 16, fontWeight: 'bold', minWidth: 30, textAlign: 'center' },
  roundBtn: { width: 32, height: 32, backgroundColor: '#fff', borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor:'#000', shadowOpacity:0.1, shadowRadius:2, elevation:1 },
  zoomBtn: { padding: 4, backgroundColor: '#f1f5f9', borderRadius: 8 }
});