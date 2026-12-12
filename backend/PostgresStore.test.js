
//  these tests fail and i have absolutely no idea why despite troubleshooting for hours but i wanted to 
// finally be able to submit something for once. i did only do 3 because i tested them one by one and each 
// one kept failing so i honestly did not see the point in continuing considering there must be something
// fundemental im missing about either how the testing works, or the code itself, since i was not given the chance to
// write the code to connect the backend to the database on my own
const {PostgresStore}   = require('./store');
const db = new PostgresStore(process.env.DATABASE_URL);

/*

//counting users
test('counting users', async() => {
    expect(await db.countUsers()).toBe(2);
   
});

//create user
test('create user', async() => {
    expect(await db.createUser('test@example.com', 'Password', 'viewer')).toBe('test@example.com', 'Password', 'viewer');
});

*/

describe("postgre storage testing \n", () => {

  test("count users", () => {
    expect(db.countUsers()).toBe(2);
  });
  

  
  test("create user", async() => {
    expect(await db.createUser('test@example.com', "Password", 'viewer')).toBe('test@example.com', "Password", 'viewer');
});


test("find user by email", async() => {
    expect(await db.findUserByEmail('test@test.com')).toBe(1, 'test@test.com', "passwordHash", 'admin');
})

});


