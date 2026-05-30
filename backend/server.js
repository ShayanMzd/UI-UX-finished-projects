const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = 'pawfood_secret_2024';

// ─── In-memory DB (replace with MongoDB/PostgreSQL in production) ──
let users = [];
let orders = [];
let cart = {};

const products = [
  { id: '1', name: 'Royal Canin Adult', brand: 'Royal Canin', category: 'dog', subcategory: 'dry', price: 45.99, originalPrice: 52.99, rating: 4.8, reviews: 1243, stock: 50, image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=400&q=80', description: 'Complete nutrition for adult dogs. Rich in protein and essential vitamins.', weight: '2kg', tags: ['bestseller', 'premium'], discount: 13 },
  { id: '2', name: 'Whiskas Ocean Fish', brand: 'Whiskas', category: 'cat', subcategory: 'wet', price: 18.99, originalPrice: 22.99, rating: 4.6, reviews: 876, stock: 80, image: 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=400&q=80', description: 'Delicious wet food for cats with real ocean fish.', weight: '400g x 12', tags: ['new'], discount: 17 },
  { id: '3', name: 'Hill\'s Science Diet Senior', brand: 'Hill\'s', category: 'dog', subcategory: 'dry', price: 62.99, originalPrice: 62.99, rating: 4.9, reviews: 2104, stock: 35, image: 'https://images.unsplash.com/photo-1601758124510-52d02ddb7cbd?w=400&q=80', description: 'Specially formulated for dogs 7 years and older.', weight: '4kg', tags: ['premium'], discount: 0 },
  { id: '4', name: 'Purina Pro Plan Cat', brand: 'Purina', category: 'cat', subcategory: 'dry', price: 38.49, originalPrice: 44.99, rating: 4.7, reviews: 1567, stock: 60, image: 'https://images.unsplash.com/photo-1518791841217-8f162f1912da?w=400&q=80', description: 'High protein dry food for adult cats.', weight: '1.5kg', tags: ['bestseller'], discount: 14 },
  { id: '5', name: 'Acana Free-Run Poultry', brand: 'Acana', category: 'dog', subcategory: 'dry', price: 78.99, originalPrice: 89.99, rating: 4.9, reviews: 934, stock: 25, image: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=400&q=80', description: 'Biologically appropriate food with free-run poultry.', weight: '6kg', tags: ['organic', 'premium'], discount: 12 },
  { id: '6', name: 'Fancy Feast Grilled Salmon', brand: 'Fancy Feast', category: 'cat', subcategory: 'wet', price: 24.99, originalPrice: 29.99, rating: 4.5, reviews: 2341, stock: 100, image: 'https://images.unsplash.com/photo-1561948955-570b270e7c36?w=400&q=80', description: 'Gourmet grilled salmon in savory broth.', weight: '85g x 24', tags: ['gourmet'], discount: 17 },
  { id: '7', name: 'Orijen Original Cat', brand: 'Orijen', category: 'cat', subcategory: 'dry', price: 54.99, originalPrice: 64.99, rating: 4.8, reviews: 712, stock: 40, image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=400&q=80', description: 'Biologically appropriate dry food for cats.', weight: '1.8kg', tags: ['premium', 'grain-free'], discount: 15 },
  { id: '8', name: 'Pedigree Puppy', brand: 'Pedigree', category: 'dog', subcategory: 'dry', price: 29.99, originalPrice: 34.99, rating: 4.6, reviews: 3102, stock: 90, image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=400&q=80', description: 'Complete nutrition for growing puppies.', weight: '3kg', tags: ['puppy', 'popular'], discount: 14 },
  { id: '9', name: 'Blue Buffalo Wilderness', brand: 'Blue Buffalo', category: 'cat', subcategory: 'dry', price: 48.99, originalPrice: 55.99, rating: 4.7, reviews: 1823, stock: 55, image: 'https://images.unsplash.com/photo-1606214174585-fe31582dc6ee?w=400&q=80', description: 'Grain-free high protein cat food inspired by wild cats.', weight: '2.3kg', tags: ['grain-free'], discount: 12 },
  { id: '10', name: 'Cesar Classics Variety Pack', brand: 'Cesar', category: 'dog', subcategory: 'wet', price: 32.99, originalPrice: 38.99, rating: 4.4, reviews: 1456, stock: 70, image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=400&q=80', description: 'Variety of flavors for adult small dogs.', weight: '100g x 24', tags: ['variety', 'small-dog'], discount: 15 },
];

// ─── Auth Middleware ──────────────────────────────────────────────
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─── Routes ──────────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', message: 'PawFood API running' }));

// Products
app.get('/api/products', (req, res) => {
  const { category, subcategory, search, sort, page = 1, limit = 12 } = req.query;
  let filtered = [...products];
  if (category) filtered = filtered.filter(p => p.category === category);
  if (subcategory) filtered = filtered.filter(p => p.subcategory === subcategory);
  if (search) filtered = filtered.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.brand.toLowerCase().includes(search.toLowerCase())
  );
  if (sort === 'price_asc') filtered.sort((a, b) => a.price - b.price);
  if (sort === 'price_desc') filtered.sort((a, b) => b.price - a.price);
  if (sort === 'rating') filtered.sort((a, b) => b.rating - a.rating);
  if (sort === 'popular') filtered.sort((a, b) => b.reviews - a.reviews);
  const total = filtered.length;
  const start = (page - 1) * limit;
  res.json({ products: filtered.slice(start, start + +limit), total, page: +page, pages: Math.ceil(total / limit) });
});

app.get('/api/products/:id', (req, res) => {
  const product = products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const related = products.filter(p => p.category === product.category && p.id !== product.id).slice(0, 4);
  res.json({ product, related });
});

// Auth
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  if (users.find(u => u.email === email)) return res.status(409).json({ error: 'Email already registered' });
  const hashed = await bcrypt.hash(password, 10);
  const user = { id: uuidv4(), name, email, phone, password: hashed, createdAt: new Date(), address: null };
  users.push(user);
  const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone } });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ id: user.id, name: user.name, email: user.email, phone: user.phone, address: user.address });
});

// Cart
app.get('/api/cart', authMiddleware, (req, res) => {
  const userCart = cart[req.user.id] || [];
  const enriched = userCart.map(item => {
    const product = products.find(p => p.id === item.productId);
    return product ? { ...item, product } : null;
  }).filter(Boolean);
  res.json({ items: enriched });
});

app.post('/api/cart', authMiddleware, (req, res) => {
  const { productId, quantity = 1 } = req.body;
  if (!cart[req.user.id]) cart[req.user.id] = [];
  const existing = cart[req.user.id].find(i => i.productId === productId);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart[req.user.id].push({ productId, quantity });
  }
  res.json({ message: 'Added to cart', cart: cart[req.user.id] });
});

app.put('/api/cart/:productId', authMiddleware, (req, res) => {
  const { quantity } = req.body;
  if (!cart[req.user.id]) return res.status(404).json({ error: 'Cart not found' });
  const item = cart[req.user.id].find(i => i.productId === req.params.productId);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (quantity <= 0) {
    cart[req.user.id] = cart[req.user.id].filter(i => i.productId !== req.params.productId);
  } else {
    item.quantity = quantity;
  }
  res.json({ message: 'Cart updated' });
});

app.delete('/api/cart/:productId', authMiddleware, (req, res) => {
  if (!cart[req.user.id]) return res.status(404).json({ error: 'Cart not found' });
  cart[req.user.id] = cart[req.user.id].filter(i => i.productId !== req.params.productId);
  res.json({ message: 'Removed from cart' });
});

// Orders
app.post('/api/orders', authMiddleware, (req, res) => {
  const { address, paymentMethod } = req.body;
  const userCart = cart[req.user.id] || [];
  if (!userCart.length) return res.status(400).json({ error: 'Cart is empty' });
  const items = userCart.map(item => {
    const product = products.find(p => p.id === item.productId);
    return { ...item, product, subtotal: product.price * item.quantity };
  });
  const total = items.reduce((s, i) => s + i.subtotal, 0);
  const order = {
    id: uuidv4().slice(0, 8).toUpperCase(),
    userId: req.user.id,
    items,
    total,
    address,
    paymentMethod,
    status: 'confirmed',
    createdAt: new Date(),
    estimatedDelivery: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
  };
  orders.push(order);
  cart[req.user.id] = [];
  res.status(201).json({ order });
});

app.get('/api/orders', authMiddleware, (req, res) => {
  const userOrders = orders.filter(o => o.userId === req.user.id);
  res.json({ orders: userOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) });
});

app.get('/api/orders/:id', authMiddleware, (req, res) => {
  const order = orders.find(o => o.id === req.params.id && o.userId === req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json({ order });
});

// User profile update
app.put('/api/users/profile', authMiddleware, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { name, phone, address } = req.body;
  if (name) user.name = name;
  if (phone) user.phone = phone;
  if (address) user.address = address;
  res.json({ id: user.id, name: user.name, email: user.email, phone: user.phone, address: user.address });
});

const PORT = 3001;
app.listen(PORT, () => console.log(`🐾 PawFood API running on http://localhost:${PORT}`));
