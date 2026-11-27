import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { authenticate, adminOnly, AuthRequest } from './middleware/auth';

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: role || 'KASIR' },
      select: { id: true, name: true, email: true, role: true }
    });
    res.status(201).json(user);
  } catch {
    res.status(400).json({ error: 'Email sudah digunakan' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Email atau password salah' });
  }
  const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET!, { expiresIn: '12h' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get('/api/categories', authenticate, async (_, res) => {
  res.json(await prisma.category.findMany({ orderBy: { name: 'asc' } }));
});

app.post('/api/categories', authenticate, adminOnly, async (req, res) => {
  const cat = await prisma.category.create({ data: { name: req.body.name } });
  res.status(201).json(cat);
});

app.get('/api/products', authenticate, async (req, res) => {
  const { search = '', categoryId, lowStock } = req.query;
  const products = await prisma.product.findMany({
    where: {
      AND: [
        {
          OR: [
            { name: { contains: String(search) } },
            { sku: { contains: String(search) } }
          ]
        },
        categoryId ? { categoryId: Number(categoryId) } : {}
      ]
    },
    include: { category: true },
    orderBy: { id: 'desc' }
  });
  const filtered = lowStock === 'true' ? products.filter((p) => p.stock <= p.minStock) : products;
  res.json(filtered);
});

app.post('/api/products', authenticate, adminOnly, async (req, res) => {
  const { sku, name, categoryId, buyPrice, sellPrice, stock, minStock } = req.body;
  try {
    const product = await prisma.product.create({
      data: {
        sku,
        name,
        categoryId: categoryId ? Number(categoryId) : null,
        buyPrice: Number(buyPrice),
        sellPrice: Number(sellPrice),
        stock: Number(stock),
        minStock: Number(minStock || 5)
      }
    });
    res.status(201).json(product);
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

app.put('/api/products/:id', authenticate, adminOnly, async (req, res) => {
  const { sku, name, categoryId, buyPrice, sellPrice, stock, minStock } = req.body;
  const updated = await prisma.product.update({
    where: { id: Number(req.params.id) },
    data: {
      sku,
      name,
      categoryId: categoryId ? Number(categoryId) : null,
      buyPrice: Number(buyPrice),
      sellPrice: Number(sellPrice),
      stock: Number(stock),
      minStock: Number(minStock)
    }
  });
  res.json(updated);
});

app.delete('/api/products/:id', authenticate, adminOnly, async (req, res) => {
  try {
    await prisma.product.delete({ where: { id: Number(req.params.id) } });
    res.json({ message: 'Terhapus' });
  } catch {
    res.status(400).json({ error: 'Produk tidak bisa dihapus karena ada riwayat transaksi' });
  }
});

app.get('/api/suppliers', authenticate, async (_, res) => {
  res.json(await prisma.supplier.findMany({ orderBy: { name: 'asc' } }));
});

app.post('/api/suppliers', authenticate, adminOnly, async (req, res) => {
  const sup = await prisma.supplier.create({ data: req.body });
  res.status(201).json(sup);
});

app.get('/api/purchase-orders', authenticate, async (_, res) => {
  const list = await prisma.purchaseOrder.findMany({
    include: { supplier: true, user: { select: { name: true } }, items: { include: { product: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(list);
});

app.post('/api/purchase-orders', authenticate, adminOnly, async (req: AuthRequest, res) => {
  const { supplierId, notes, items } = req.body;
  try {
    const result = await prisma.$transaction(async (tx) => {
      let totalCost = 0;
      for (const item of items) {
        totalCost += Number(item.unitCost) * Number(item.quantity);
        await tx.product.update({
          where: { id: Number(item.productId) },
          data: { stock: { increment: Number(item.quantity) }, buyPrice: Number(item.unitCost) }
        });
      }
      return tx.purchaseOrder.create({
        data: {
          poNumber: `PO-${Date.now()}`,
          supplierId: Number(supplierId),
          userId: req.user!.id,
          totalCost,
          notes,
          items: {
            create: items.map((i: any) => ({
              productId: Number(i.productId),
              quantity: Number(i.quantity),
              unitCost: Number(i.unitCost)
            }))
          }
        },
        include: { supplier: true, items: { include: { product: true } } }
      });
    });
    res.status(201).json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/transactions', authenticate, async (_, res) => {
  const list = await prisma.transaction.findMany({
    include: {
      user: { select: { name: true } },
      items: { include: { product: { select: { name: true, sku: true } } } }
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json(list);
});

app.post('/api/transactions', authenticate, async (req: AuthRequest, res) => {
  const { items, paymentMethod = 'CASH', cashPaid } = req.body;
  try {
    const trx = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      const itemRecords = [];
      for (const item of items) {
        const product = await tx.product.findUnique({ where: { id: Number(item.productId) } });
        if (!product) throw new Error('Produk tidak ditemukan');
        if (product.stock < item.quantity) throw new Error(`Stok ${product.name} tidak cukup`);
        const subtotal = Number(product.sellPrice) * Number(item.quantity);
        totalAmount += subtotal;
        await tx.product.update({
          where: { id: product.id },
          data: { stock: { decrement: Number(item.quantity) } }
        });
        itemRecords.push({
          productId: product.id,
          quantity: Number(item.quantity),
          unitPrice: product.sellPrice,
          subtotal
        });
      }
      const paid = Number(cashPaid || totalAmount);
      if (paid < totalAmount) throw new Error('Uang pembayaran kurang dari total belanja');
      return tx.transaction.create({
        data: {
          invoiceNumber: `INV-${Date.now()}`,
          userId: req.user!.id,
          totalAmount,
          cashPaid: paid,
          changeAmount: paid - totalAmount,
          paymentMethod,
          items: { create: itemRecords }
        },
        include: {
          user: { select: { name: true } },
          items: { include: { product: { select: { name: true, sku: true } } } }
        }
      });
    });
    res.status(201).json(trx);
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/stats', authenticate, async (_, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [todayTrx, allProducts, recentTrx] = await Promise.all([
    prisma.transaction.findMany({ where: { createdAt: { gte: today } } }),
    prisma.product.findMany(),
    prisma.transaction.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) } },
      orderBy: { createdAt: 'asc' }
    })
  ]);
  const todayRevenue = todayTrx.reduce((sum, t) => sum + Number(t.totalAmount), 0);
  const lowStockCount = allProducts.filter((p) => p.stock <= p.minStock).length;
  const chartMap: Record<string, number> = {};
  recentTrx.forEach((t) => {
    const dateKey = new Date(t.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    chartMap[dateKey] = (chartMap[dateKey] || 0) + Number(t.totalAmount);
  });
  res.json({
    todayRevenue,
    todayTransactions: todayTrx.length,
    totalProducts: allProducts.length,
    lowStockCount,
    chart: Object.entries(chartMap).map(([date, total]) => ({ date, total }))
  });
});

app.listen(process.env.PORT || 5000, () => console.log('Backend POS berjalan di http://localhost:5000'));
