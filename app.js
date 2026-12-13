const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Serves index.html, style.css and script.js from /public
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// Sample product data (replace with a database later)
const products = [
  { id: 1, name: "Sneakers", price: 25000 },
  { id: 2, name: "Backpack", price: 15000 },
  { id: 3, name: "Wrist Watch", price: 30000 },
];

// API route the front end will call
app.get("/api/products", (req, res) => {
  res.json(products);
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));