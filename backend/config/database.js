import { readFileSync } from 'node:fs';
import mysql from 'mysql2/promise';

// Gunakan soket untuk pengujian lokal dan TLS terverifikasi untuk koneksi cloud.
function opsiDatabase() {
    const env = process.env;
    const lokal = Boolean(env.MYSQL_SOCKET);
    if (!env.MYSQL_USER || (!lokal && (!env.MYSQL_HOST || !env.MYSQL_PASSWORD))) {
        throw new Error('Lengkapi konfigurasi MySQL di backend/.env.');
    }

    return {
        host: env.MYSQL_HOST,
        port: Number(env.MYSQL_PORT || 3306),
        socketPath: env.MYSQL_SOCKET,
        user: env.MYSQL_USER,
        password: env.MYSQL_PASSWORD,
        database: env.MYSQL_DATABASE || 'db_arsip_kuliah',
        charset: 'utf8mb4',
        ssl: lokal ? undefined : {
            rejectUnauthorized: true,
            ca: env.MYSQL_CA_FILE ? readFileSync(env.MYSQL_CA_FILE) : undefined,
        },
    };
}

// Batasi dukungan banyak pernyataan SQL pada skrip impor lokal.
export function bukaDatabase({ impor = false } = {}) {
    return mysql.createConnection({ ...opsiDatabase(), multipleStatements: impor });
}

// Sisakan satu koneksi untuk administrasi pada paket Filess dengan batas lima.
export function buatPool() {
    return mysql.createPool({ ...opsiDatabase(), connectionLimit: 4, queueLimit: 32 });
}

// Gunakan satu koneksi hingga seluruh perubahan berhasil atau dibatalkan.
export async function transaksi(pool, pekerjaan) {
    const db = await pool.getConnection();
    try {
        await db.beginTransaction();
        const hasil = await pekerjaan(db);
        await db.commit();
        return hasil;
    } catch (error) {
        await db.rollback();
        throw error;
    } finally {
        db.release();
    }
}
