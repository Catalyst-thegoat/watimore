const express = require('express');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3009;

// Demo users storage (replace with database in production)
const users = new Map();
const subscriptions = new Map();

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ============= AUTH ROUTES =============

app.post('/api/auth/register', (req, res) => {
    const { email, password, name, phone } = req.body;
    
    if (!email || !password || !name) {
        return res.status(400).json({ error: 'Missing required fields' });
    }
    
    if (users.has(email)) {
        return res.status(400).json({ error: 'Email already exists' });
    }
    
    const user = {
        id: crypto.randomUUID(),
        email,
        password: crypto.createHash('md5').update(password).digest('hex'),
        name,
        phone: phone || null,
        createdAt: new Date().toISOString(),
        plan: 'free',
        messagesUsed: 0,
        messagesLimit: 100
    };
    
    users.set(email, user);
    
    res.json({ 
        success: true,
        user: { id: user.id, email: user.email, name: user.name, plan: user.plan },
        token: crypto.randomBytes(32).toString('hex')
    });
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    
    const user = users.get(email);
    if (!user || user.password !== crypto.createHash('md5').update(password).digest('hex')) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    res.json({ 
        success: true,
        user: { id: user.id, email: user.email, name: user.name, plan: user.plan },
        token: crypto.randomBytes(32).toString('hex')
    });
});

// ============= SUBSCRIPTION ROUTES (CMI Integration) =============

app.post('/api/subscription/create', (req, res) => {
    const { plan, userId } = req.body;
    
    const plans = {
        free: { price: 0, messages: 100 },
        pro: { price: 199, messages: null },
        business: { price: 499, messages: null }
    };
    
    const selectedPlan = plans[plan];
    if (!selectedPlan) {
        return res.status(400).json({ error: 'Invalid plan' });
    }
    
    // In production, this would redirect to CMI payment
    const paymentUrl = selectedPlan.price === 0 
        ? null 
        : `https://cmi.ma/pay?amount=${selectedPlan.price}&user=${userId}&plan=${plan}`;
    
    subscriptions.set(userId, { plan, createdAt: new Date().toISOString(), paymentUrl });
    
    res.json({ 
        success: true, 
        plan,
        price: selectedPlan.price,
        paymentUrl,
        message: selectedPlan.price === 0 ? 'Plan activated' : 'Proceed to payment'
    });
});

// ============= CHAT ROUTES =============

app.post('/api/chat/send', (req, res) => {
    const { userId, phone, message } = req.body;
    
    // In production, this would use WhatsApp Business API
    // For demo, simulate sending
    
    const user = Array.from(users.values()).find(u => u.id === userId);
    if (user && user.messagesUsed >= user.messagesLimit && user.plan !== 'free') {
        return res.status(403).json({ error: 'Message limit reached. Upgrade your plan.' });
    }
    
    res.json({ 
        success: true,
        messageId: crypto.randomUUID(),
        status: 'sent',
        timestamp: new Date().toISOString()
    });
});

// ============= DASHBOARD =============

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// ============= HEALTH CHECK =============

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', venture: 'watimore', uptime: process.uptime() });
});

// Start server
app.listen(PORT, () => {
    console.log(`💬 wati.morocco running on http://localhost:${PORT}`);
});
