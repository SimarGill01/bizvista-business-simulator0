const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("BizVista Backend is Running!");
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "BizVista API is working!"
  });
});

const PORT = 5000;

app.listen(PORT, () => {
  console.log(`BizVista server running on port ${PORT}`);
});
