import SQLite from 'react-native-sqlite-storage';

SQLite.enablePromise(true);

const DATABASE_NAME = 'Anemometer.db';
const TABLE_NAME = 'sensor_data';

export const getDBConnection = async () => {
  return SQLite.openDatabase({ name: DATABASE_NAME, location: 'default' });
};

export const createTable = async (db: SQLite.SQLiteDatabase) => {
  const query = `CREATE TABLE IF NOT EXISTS ${TABLE_NAME} (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp INTEGER,
        value REAL,
        type TEXT
    );`;
  await db.executeSql(query);
};

export const saveRecord = async (db: SQLite.SQLiteDatabase, value: number, type: 'periodic' | 'manual') => {
  const query = `INSERT INTO ${TABLE_NAME} (timestamp, value, type) VALUES (?, ?, ?)`;
  return db.executeSql(query, [Date.now(), value, type]);
};

export const getRecords = async (db: SQLite.SQLiteDatabase) => {
  const records: any[] = [];
  const results = await db.executeSql(`SELECT * FROM ${TABLE_NAME} ORDER BY timestamp ASC`);
  results.forEach((result: { rows: { length: number; item: (arg0: number) => any; }; }) => {
    for (let i = 0; i < result.rows.length; i++) {
      records.push(result.rows.item(i));
    }
  });
  return records;
};

export const deleteOldRecords = async (db: SQLite.SQLiteDatabase, hours: number = 24) => {
  const cutoffTime = Date.now() - (hours * 60 * 60 * 1000);
  const query = `DELETE FROM ${TABLE_NAME} WHERE timestamp < ?`;
  return db.executeSql(query, [cutoffTime]);
};

export const clearDatabase = async (db: SQLite.SQLiteDatabase) => {
  const query = `DELETE FROM ${TABLE_NAME}`;
  return db.executeSql(query);
};
