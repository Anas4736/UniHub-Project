require("dotenv").config();

const oracledb = require("oracledb");

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectString: process.env.DB_CONNECTION_STRING
};

async function run() {
    let connection;

    try {
        connection = await oracledb.getConnection(dbConfig);

        console.log("Connected to Oracle successfully!");

        const result = await connection.execute(
            "SELECT 'UniHub Database Ready' FROM DUAL"
        );

        console.log(result.rows);

    } catch (err) {
        console.error(err.message);

    } finally {
        if (connection) {
            await connection.close();
        }
    }
}

run();