const bcrypt = require('bcryptjs');

const users = [
  {
    id: 1,
    username: "ahmed123",
    email: "ahmed@example.com",
    password: "$2a$10$XOPbrlUPQdwdJUpSrIF6X.LbE14qsMmKGhM1A8W9iqDOMJVF7M9V2", // password123
    createdAt: "2024-01-15"
  },
  {
    id: 2,
    username: "sara_90",
    email: "sara@example.com",
    password: "$2a$10$8WjT.RDXaB1IRvXMI9eM.eYiyoXTBqMBH9uCz2q.WP1Qg6FPGWjPS", // sara1234
    createdAt: "2024-01-20"
  },
  {
    id: 3,
    username: "mohammed_ali",
    email: "mohammed@example.com",
    password: "$2a$10$YFXXqi9eJbOmG.FPQQw9.O1V1gckd3G6z1TRx.BLMqmFHvCbPFazO", // moh2024
    createdAt: "2024-02-01"
  },
  {
    id: 4,
    username: "fatima2024",
    email: "fatima@example.com",
    password: "$2a$10$YK0RxA9vRyZt.h8tVG0VY.Xf6UyGZFXk6jWnxF7gGKsUHgYqHg4Hy", // fatima123
    createdAt: "2024-02-10"
  },
  {
    id: 5,
    username: "ali",
    email: "ali@example.com",
    password: "$2a$10$YFXXqi9eJbOmG.FPQQw9.O1V1gckd3G6z1TRx.BLMqmFHvCbPFazO", // 123123
    createdAt: "2024-02-15"
  }
];

module.exports = users;
