

const {PostgresStore}   = require('./store');
//counting users

test('counting users', async() => {
    const db = new PostgresStore(process.env.DATABASE_URL);
    const count = await db.countUsers();
    expect(count).toBe(2);
   
});





