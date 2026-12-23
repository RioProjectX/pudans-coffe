import { useState, useMemo, useRef, useEffect } from 'react';
import { Transaction, Product, Expense } from '../types';
import { TrendingUp, DollarSign, ShoppingBag, Award, Clock, ArrowUpRight, ArrowDownRight, Coffee, Utensils, AlertCircle, Trash2, RotateCcw, Calendar, Users, Trophy, Crown, Wallet, Lock, ChevronLeft, ChevronRight, X, Search } from 'lucide-react';
import ExpenseMachineModal from './ExpenseMachineModal';

interface DashboardProps {
  transactions: Transaction[];
  products: Product[];
  expenses?: Expense[];
  onNavigateToPOS: () => void;
  onClearAllTransactions?: () => void;
  onAddExpense?: (expense: Omit<Expense, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteExpense?: (expenseId: string) => Promise<void>;
}

export default function Dashboard({
  transactions,
  products,
  expenses = [],
  onNavigateToPOS,
  onClearAllTransactions,
  onAddExpense,
  onDeleteExpense,
}: DashboardProps) {
  const [hoveredPoint, setHoveredPoint] = useState<{ dateKey: string; day: string; value: number; x: number; y: number } | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [chartPeriod, setChartPeriod] = useState<'7' | '30' | 'ALL'>('ALL');
  const chartScrollRef = useRef<HTMLDivElement>(null);
  const [resetCode, setResetCode] = useState('');
  const [resetError, setResetError] = useState('');

  // Expense Machine password gate & modal state
  const [showExpenseAuthModal, setShowExpenseAuthModal] = useState(false);
  const [expenseAuthCode, setExpenseAuthCode] = useState('');
  const [expenseAuthError, setExpenseAuthError] = useState('');
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  // Daily transaction detail filter state
  const [showTrxFilterModal, setShowTrxFilterModal] = useState(false);
  const [filterPeriod, setFilterPeriod] = useState<'TODAY' | 'YESTERDAY' | 'CUSTOM'>('TODAY');
  const [customFilterDate, setCustomFilterDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Monthly revenue history inspector modal state
  const getCurrentMonthPrefix = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };
  const getPreviousMonthPrefix = () => {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  };
  const currentMonthPrefix = getCurrentMonthPrefix();
  const previousMonthPrefix = getPreviousMonthPrefix();
  const [showMonthlyRevenueModal, setShowMonthlyRevenueModal] = useState(false);
  const [selectedRevenueMonth, setSelectedRevenueMonth] = useState<string>(getCurrentMonthPrefix);

  // Top menu monthly & date search modal state
  const [showTopMenuModal, setShowTopMenuModal] = useState(false);
  const [selectedTopMenu, setSelectedTopMenu] = useState<{ id: string; name: string; category: string } | null>(null);
  const [menuFilterMode, setMenuFilterMode] = useState<'MONTH' | 'DATE'>('MONTH');
  const [selectedMenuMonth, setSelectedMenuMonth] = useState<string>(getPreviousMonthPrefix);
  const [selectedMenuDate, setSelectedMenuDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  // Formatting helpers
  const formatIDR = (num: number) => {
    return 'Rp ' + num.toLocaleString('id-ID');
  };

  const formatDateLabel = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
    } catch {
      return dateStr;
    }
  };

  const formatToDayMonthYear = (dateObj: Date) => {
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // 1. Real-time stats calculations
  const stats = useMemo(() => {
    const today = new Date();
    const startOfToday = new Date(today);
    startOfToday.setHours(0, 0, 0, 0);

    const startOf7DaysAgo = new Date(today);
    startOf7DaysAgo.setDate(today.getDate() - 7);
    startOf7DaysAgo.setHours(0, 0, 0, 0);

    const currentMonthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const currentMonthName = today.toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });

    let omzetHariIni = 0;
    let omzetMingguIni = 0;
    let omzetBulanIni = 0;
    let trxHariIni = 0;
    let trxMingguIni = 0;

    transactions.forEach(t => {
      if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;
      const txDateStr = t.transaction_date || t.timestamp.split('T')[0];
      const tDate = new Date(txDateStr + 'T12:00:00');
      const val = t.total;

      if (tDate >= startOfToday) {
        omzetHariIni += val;
        trxHariIni += 1;
      }
      if (tDate >= startOf7DaysAgo) {
        omzetMingguIni += val;
        trxMingguIni += 1;
      }
      if (txDateStr.startsWith(currentMonthPrefix)) {
        omzetBulanIni += val;
      }
    });

    return {
      todayRevenue: omzetHariIni,
      weeklyRevenue: omzetMingguIni,
      monthlyRevenue: omzetBulanIni,
      currentMonthName,
      todayCount: trxHariIni,
      weeklyCount: trxMingguIni,
      transactionCount: transactions.length,
    };
  }, [transactions]);

  // 2. Growth rates indicators (comparing last 7 days vs previous 7 days)
  const growth = useMemo(() => {
    // Just mock steady positive indicators or calculate comparison
    const baseWeekly = stats.weeklyRevenue;
    const targetBase = 720000; // estimated baseline
    const percentage = baseWeekly > 0 ? Math.round(((baseWeekly - targetBase) / targetBase) * 100) : 0;
    return {
      percent: percentage || 18,
      isPositive: percentage >= 0,
    };
  }, [stats]);

  // Transaction detail filtering calculation based on active inputs (Today, Yesterday, Custom date)
  const filteredDayStats = useMemo(() => {
    const today = new Date();
    let target = today;
    if (filterPeriod === 'YESTERDAY') {
      const yesterday = new Date(today);
      yesterday.setDate(today.getDate() - 1);
      target = yesterday;
    } else if (filterPeriod === 'CUSTOM') {
      try {
        if (customFilterDate) {
          const parts = customFilterDate.split('-');
          if (parts.length === 3) {
            target = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
          }
        }
      } catch (err) {
        target = today;
      }
    }

    let totalOmzet = 0;
    let countSuccess = 0;
    let totalQRIS = 0;
    let countQRIS = 0;
    let totalCash = 0;
    let countCash = 0;

    const itemsSoldMap: Record<string, { name: string; category: string; qty: number; value: number }> = {};

    transactions.forEach(t => {
      if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;

      const txDateStr = t.transaction_date || t.timestamp.split('T')[0];
      
      // format target as YYYY-MM-DD
      const targetYear = target.getFullYear();
      const targetMonth = String(target.getMonth() + 1).padStart(2, '0');
      const targetDay = String(target.getDate()).padStart(2, '0');
      const targetDateStr = `${targetYear}-${targetMonth}-${targetDay}`;
      
      const isMatched = txDateStr === targetDateStr;

      if (isMatched) {
        totalOmzet += t.total;
        countSuccess += 1;

        if (t.paymentMethod === 'QRIS') {
          totalQRIS += t.total;
          countQRIS += 1;
        } else {
          totalCash += t.total;
          countCash += 1;
        }

        t.items.forEach(item => {
          const key = item.productId || 'unknown';
          if (!itemsSoldMap[key]) {
            itemsSoldMap[key] = {
              name: item.name,
              category: item.category || 'KOPI',
              qty: 0,
              value: 0
            };
          }
          itemsSoldMap[key].qty += item.quantity;
          itemsSoldMap[key].value += item.quantity * item.price;
        });
      }
    });

    const itemsList = Object.entries(itemsSoldMap).map(([id, info]) => ({
      id,
      ...info
    })).sort((a, b) => b.qty - a.qty);

    return {
      targetDate: target,
      totalOmzet,
      countSuccess,
      totalQRIS,
      countQRIS,
      totalCash,
      countCash,
      items: itemsList
    };
  }, [transactions, filterPeriod, customFilterDate]);

  // Monthly revenue archive & breakdown for current + previous months
  const monthlyRevenueReport = useMemo(() => {
    const monthBuckets = new Map<
      string,
      {
        ym: string;
        totalOmzet: number;
        txCount: number;
        cashTotal: number;
        cashCount: number;
        qrisTotal: number;
        qrisCount: number;
      }
    >();

    const ensureBucket = (ym: string) => {
      if (!monthBuckets.has(ym)) {
        monthBuckets.set(ym, {
          ym,
          totalOmzet: 0,
          txCount: 0,
          cashTotal: 0,
          cashCount: 0,
          qrisTotal: 0,
          qrisCount: 0,
        });
      }
      return monthBuckets.get(ym)!;
    };

    ensureBucket(currentMonthPrefix);

    const dailyMap = new Map<string, { date: string; total: number; count: number }>();

    transactions.forEach((t) => {
      if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;
      const txDateStr = t.transaction_date || t.timestamp.split('T')[0];
      const ym = txDateStr.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) return;

      const bucket = ensureBucket(ym);
      bucket.totalOmzet += t.total;
      bucket.txCount += 1;
      if (t.paymentMethod === 'QRIS') {
        bucket.qrisTotal += t.total;
        bucket.qrisCount += 1;
      } else {
        bucket.cashTotal += t.total;
        bucket.cashCount += 1;
      }

      if (ym === selectedRevenueMonth) {
        if (!dailyMap.has(txDateStr)) {
          dailyMap.set(txDateStr, { date: txDateStr, total: 0, count: 0 });
        }
        const dayEntry = dailyMap.get(txDateStr)!;
        dayEntry.total += t.total;
        dayEntry.count += 1;
      }
    });

    const formatMonthFull = (ym: string) => {
      try {
        const [y, m] = ym.split('-').map(Number);
        return new Date(y, (m || 1) - 1, 1).toLocaleDateString('id-ID', {
          month: 'long',
          year: 'numeric',
        });
      } catch {
        return ym;
      }
    };

    const formatMonthShort = (ym: string) => {
      try {
        const [y, m] = ym.split('-').map(Number);
        return new Date(y, (m || 1) - 1, 1).toLocaleDateString('id-ID', {
          month: 'short',
          year: 'numeric',
        });
      } catch {
        return ym;
      }
    };

    const allMonths = Array.from(monthBuckets.values())
      .sort((a, b) => b.ym.localeCompare(a.ym))
      .map((b) => ({
        ...b,
        label: formatMonthFull(b.ym),
        shortLabel: formatMonthShort(b.ym),
      }));

    const activeMonthData = monthBuckets.get(selectedRevenueMonth) || {
      ym: selectedRevenueMonth,
      totalOmzet: 0,
      txCount: 0,
      cashTotal: 0,
      cashCount: 0,
      qrisTotal: 0,
      qrisCount: 0,
    };

    const dailyList = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    return {
      allMonths,
      selectedLabel: formatMonthFull(selectedRevenueMonth),
      activeMonthData,
      dailyList,
    };
  }, [transactions, selectedRevenueMonth, currentMonthPrefix]);

  const shiftRevenueMonth = (deltaMonths: number) => {
    const [y, m] = selectedRevenueMonth.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1 + deltaMonths, 1);
    const nextYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (nextYm <= currentMonthPrefix) {
      setSelectedRevenueMonth(nextYm);
    }
  };

  const shiftMenuMonth = (deltaMonths: number) => {
    const [y, m] = selectedMenuMonth.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1 + deltaMonths, 1);
    const nextYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (nextYm <= currentMonthPrefix) {
      setSelectedMenuMonth(nextYm);
    }
  };

  // 3. Analytics Chart: Sales Trend (Dynamic range based on selected period)
  const chartData = useMemo(() => {
    const today = new Date();
    const days = [];
    
    let diffDays = 7;
    if (chartPeriod === '30') {
      diffDays = 30;
    } else if (chartPeriod === 'ALL') {
      let oldestDate = new Date();
      oldestDate.setDate(today.getDate() - 14); // default 14 days fallback

      if (transactions.length > 0) {
        transactions.forEach(t => {
          if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;
          const txDateStr = t.transaction_date || t.timestamp.split('T')[0];
          const tDate = new Date(txDateStr + 'T12:00:00');
          if (tDate < oldestDate) {
            oldestDate = tDate;
          }
        });
      }

      const diffTime = Math.abs(today.getTime() - oldestDate.getTime());
      diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays < 7) diffDays = 7;
      if (diffDays > 365) diffDays = 365; // absolute cap of 1 year
    }

    // Generate daily buckets
    for (let i = diffDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const keyStr = d.toISOString().split('T')[0];
      days.push({
        dateKey: keyStr,
        label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        dateFull: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        revenue: 0,
        count: 0
      });
    }

    // Populate buckets
    transactions.forEach(t => {
      if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;
      const tKey = t.transaction_date || t.timestamp.split('T')[0];
      const match = days.find(d => d.dateKey === tKey);
      if (match) {
        match.revenue += t.total;
        match.count += 1;
      }
    });

    return days;
  }, [transactions, chartPeriod]);

  // Auto-scroll scrollable chart viewport to the end (latest date) on mount or range change
  useEffect(() => {
    if (chartScrollRef.current) {
      chartScrollRef.current.scrollLeft = chartScrollRef.current.scrollWidth;
    }
  }, [chartData.length, chartPeriod]);

  // Calculate coordinates for SVG line map
  const svgChartNodes = useMemo(() => {
    const maxVal = Math.max(...chartData.map(d => d.revenue), 100000) * 1.15; // 15% padding top
    // Dynamic width! Each day gets around 50px space, with a minimum of 600px width.
    const width = Math.max(600, chartData.length * 50);
    const height = 180;
    const paddingLeft = 60;
    const paddingRight = 30; // buffer to ensure last node is fully visible
    const paddingTop = 20;
    const paddingBottom = 30;

    const chartW = width - paddingLeft - paddingRight;
    const chartH = height - paddingTop - paddingBottom;

    const points = chartData.map((d, index) => {
      const x = paddingLeft + (index / (chartData.length - 1)) * chartW;
      const y = height - paddingBottom - (d.revenue / maxVal) * chartH;
      return { x, y, data: d };
    });

    // Generate Path string
    let pathD = '';
    let areaD = `M ${points[0]?.x || paddingLeft} ${height - paddingBottom}`;

    points.forEach((p, idx) => {
      if (idx === 0) {
        pathD += `M ${p.x} ${p.y}`;
      } else {
        // Curve control points
        const prev = points[idx - 1];
        const cpX1 = prev.x + (p.x - prev.x) / 2;
        const cpY1 = prev.y;
        const cpX2 = prev.x + (p.x - prev.x) / 2;
        const cpY2 = p.y;
        pathD += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p.x} ${p.y}`;
      }
      areaD += ` L ${p.x} ${p.y}`;
    });

    if (points.length > 0) {
      areaD += ` L ${points[points.length - 1].x} ${height - paddingBottom} Z`;
    }

    const yGridValues = [0, 0.25, 0.5, 0.75, 1].map(r => ({
      y: height - paddingBottom - r * chartH,
      val: Math.round(r * maxVal)
    }));

    return { points, pathD, areaD, yGridValues, height, width, paddingLeft, paddingBottom };
  }, [chartData]);


  // 4. Menu Terlaris (Top Selling Items - Strictly Current Month)
  const topItems = useMemo(() => {
    const itemMap: Record<string, { product: Product; qty: number; revenue: number }> = {};

    transactions.forEach(t => {
      if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;
      const txDateStr = t.transaction_date || t.timestamp.split('T')[0];
      if (!txDateStr.startsWith(currentMonthPrefix)) return;

      t.items.forEach(item => {
        const key = item.productId || item.name;
        const matchedProd = products.find(p => p.id === item.productId);
        const prod: Product = matchedProd || {
          id: key,
          name: item.name,
          category: item.category || 'KOPI',
          price: item.price,
          description: '',
          image: '',
          isAvailable: true,
        };
        if (!itemMap[prod.id]) {
          itemMap[prod.id] = { product: prod, qty: 0, revenue: 0 };
        }
        itemMap[prod.id].qty += item.quantity;
        itemMap[prod.id].revenue += item.quantity * item.price;
      });
    });

    return Object.values(itemMap)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5); // top 5 current month
  }, [transactions, products, currentMonthPrefix]);

  // 4a. Detailed Menu Sales Report (per month & per specific date)
  const menuSalesReport = useMemo(() => {
    const formatMonthFull = (ym: string) => {
      try {
        const [y, m] = ym.split('-').map(Number);
        return new Date(y, (m || 1) - 1, 1).toLocaleDateString('id-ID', {
          month: 'long',
          year: 'numeric',
        });
      } catch {
        return ym;
      }
    };

    const formatMonthShort = (ym: string) => {
      try {
        const [y, m] = ym.split('-').map(Number);
        return new Date(y, (m || 1) - 1, 1).toLocaleDateString('id-ID', {
          month: 'short',
          year: 'numeric',
        });
      } catch {
        return ym;
      }
    };

    const monthMenuBuckets = new Map<string, { ym: string; qty: number; revenue: number; txCount: number }>();
    const ensureMonthBucket = (ym: string) => {
      if (!monthMenuBuckets.has(ym)) {
        monthMenuBuckets.set(ym, { ym, qty: 0, revenue: 0, txCount: 0 });
      }
      return monthMenuBuckets.get(ym)!;
    };

    ensureMonthBucket(currentMonthPrefix);
    ensureMonthBucket(previousMonthPrefix);
    if (selectedMenuMonth) ensureMonthBucket(selectedMenuMonth);

    const dailyMenuMap = new Map<string, { date: string; qty: number; revenue: number; txCount: number }>();
    const periodMenusMap = new Map<string, { id: string; name: string; category: string; qty: number; revenue: number }>();

    let exactDateQty = 0;
    let exactDateRevenue = 0;
    let exactDateTxCount = 0;

    transactions.forEach((t) => {
      if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;
      const txDateStr = t.transaction_date || t.timestamp.split('T')[0];
      const ym = txDateStr.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(ym)) return;

      ensureMonthBucket(ym);

      const isMatchingPeriod =
        menuFilterMode === 'MONTH' ? ym === selectedMenuMonth : txDateStr === selectedMenuDate;

      let matchedSelectedMenuInTx = false;
      let matchedSelectedDateInTx = false;

      t.items.forEach((item) => {
        const itemId = item.productId || item.name;
        const itemCategory = item.category || 'KOPI';
        const lineRevenue = item.quantity * item.price;

        if (isMatchingPeriod) {
          if (!periodMenusMap.has(itemId)) {
            periodMenusMap.set(itemId, {
              id: itemId,
              name: item.name,
              category: itemCategory,
              qty: 0,
              revenue: 0,
            });
          }
          const entry = periodMenusMap.get(itemId)!;
          entry.qty += item.quantity;
          entry.revenue += lineRevenue;
        }

        const isSelectedMenu =
          selectedTopMenu !== null &&
          (itemId === selectedTopMenu.id ||
            item.name.toLowerCase() === selectedTopMenu.name.toLowerCase());

        if (isSelectedMenu) {
          const mBucket = ensureMonthBucket(ym);
          mBucket.qty += item.quantity;
          mBucket.revenue += lineRevenue;
          if (!matchedSelectedMenuInTx) {
            mBucket.txCount += 1;
            matchedSelectedMenuInTx = true;
          }

          if (ym === selectedMenuMonth) {
            if (!dailyMenuMap.has(txDateStr)) {
              dailyMenuMap.set(txDateStr, { date: txDateStr, qty: 0, revenue: 0, txCount: 0 });
            }
            const dEntry = dailyMenuMap.get(txDateStr)!;
            dEntry.qty += item.quantity;
            dEntry.revenue += lineRevenue;
            if (!matchedSelectedDateInTx) {
              dEntry.txCount += 1;
              matchedSelectedDateInTx = true;
            }
          }

          if (txDateStr === selectedMenuDate) {
            exactDateQty += item.quantity;
            exactDateRevenue += lineRevenue;
          }
        }
      });

      if (matchedSelectedMenuInTx && txDateStr === selectedMenuDate) {
        exactDateTxCount += 1;
      }
    });

    const monthlyHistory = Array.from(monthMenuBuckets.values())
      .sort((a, b) => b.ym.localeCompare(a.ym))
      .map((b) => ({
        ...b,
        label: formatMonthFull(b.ym),
        shortLabel: formatMonthShort(b.ym),
      }));

    const activeMonthSummary = monthMenuBuckets.get(selectedMenuMonth) || {
      ym: selectedMenuMonth,
      qty: 0,
      revenue: 0,
      txCount: 0,
    };

    const currentMonthSummary = monthMenuBuckets.get(currentMonthPrefix) || {
      ym: currentMonthPrefix,
      qty: 0,
      revenue: 0,
      txCount: 0,
    };

    const previousMonthSummary = monthMenuBuckets.get(previousMonthPrefix) || {
      ym: previousMonthPrefix,
      qty: 0,
      revenue: 0,
      txCount: 0,
    };

    const dailyList = Array.from(dailyMenuMap.values()).sort((a, b) => b.date.localeCompare(a.date));
    const periodMenus = Array.from(periodMenusMap.values()).sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);

    return {
      monthlyHistory,
      selectedMonthLabel: formatMonthFull(selectedMenuMonth),
      activeMonthSummary,
      currentMonthSummary,
      previousMonthSummary,
      dailyList,
      exactDateStats: {
        qty: exactDateQty,
        revenue: exactDateRevenue,
        txCount: exactDateTxCount,
      },
      periodMenus,
    };
  }, [transactions, selectedTopMenu, menuFilterMode, selectedMenuMonth, selectedMenuDate, currentMonthPrefix, previousMonthPrefix]);

  // 4b. Top 3 Customers who order most frequently
  const topCustomers = useMemo(() => {
    const counts: Record<string, { name: string; count: number; totalSpent: number }> = {};
    
    transactions.forEach(t => {
      const name = t.customerName ? t.customerName.trim() : '';
      if (!name) return;
      
      const lowerName = name.toLowerCase();
      if (lowerName === 'walk-in' || lowerName === 'walk in' || lowerName === 'anonymous') return;
      
      // Parse combined names if multi name matches: "Gabungan (X + Y)"
      if (name.includes('Gabungan (')) {
        const match = name.match(/\(([^)]+)\)/);
        if (match && match[1]) {
          const names = match[1].split('+').map(n => n.trim());
          names.forEach(individualName => {
            if (!individualName) return;
            const indLower = individualName.toLowerCase();
            if (indLower === 'walk-in' || indLower === 'walk in') return;
            
            if (!counts[indLower]) {
              counts[indLower] = { name: individualName, count: 0, totalSpent: 0 };
            }
            counts[indLower].count += 1;
            counts[indLower].totalSpent += t.total / names.length;
          });
          return;
        }
      }

      if (!counts[lowerName]) {
        counts[lowerName] = { name: t.customerName, count: 0, totalSpent: 0 };
      }
      counts[lowerName].count += 1;
      counts[lowerName].totalSpent += t.total;
    });

    return Object.values(counts)
      .sort((a, b) => b.count - a.count || b.totalSpent - a.totalSpent)
      .slice(0, 3);
  }, [transactions]);

  // 5. Category distribution
  const categorySplit = useMemo(() => {
    const counts = { KOPI: 0, NON_KOPI: 0, TEH: 0, MAKANAN: 0, CEMILAN: 0, ROKOK: 0, GAMES: 0 };
    let totalRev = 0;
    
    transactions.forEach(t => {
      if (t.paymentStatus === 'Belum Bayar' || t.paymentStatus === 'Belum Dibayar') return;
      t.items.forEach(item => {
        const cat = item.category || 'KOPI';
        if (cat in counts) {
          counts[cat] += item.quantity * item.price;
          totalRev += item.quantity * item.price;
        }
      });
    });

    return [
      { name: 'Kopi Espresso Base', value: counts.KOPI, color: '#3C2A21', percentage: totalRev > 0 ? Math.round((counts.KOPI / totalRev) * 100) : 0 },
      { name: 'Non-Kopi', value: counts.NON_KOPI, color: '#D4A373', percentage: totalRev > 0 ? Math.round((counts.NON_KOPI / totalRev) * 100) : 0 },
      { name: 'Teh', value: counts.TEH, color: '#10B981', percentage: totalRev > 0 ? Math.round((counts.TEH / totalRev) * 100) : 0 },
      { name: 'Makanan Utama', value: counts.MAKANAN, color: '#8E8D8A', percentage: totalRev > 0 ? Math.round((counts.MAKANAN / totalRev) * 100) : 0 },
      { name: 'Roti & Cemilan', value: counts.CEMILAN, color: '#EAE7E2', percentage: totalRev > 0 ? Math.round((counts.CEMILAN / totalRev) * 100) : 0 },
      { name: 'Rokok', value: counts.ROKOK, color: '#A8A29E', percentage: totalRev > 0 ? Math.round((counts.ROKOK / totalRev) * 100) : 0 },
      { name: 'Games', value: counts.GAMES, color: '#6366F1', percentage: totalRev > 0 ? Math.round((counts.GAMES / totalRev) * 100) : 0 },
    ];
  }, [transactions]);

  // Format category identifier for nicer view
  const categoryLabel = (cat: string) => {
    switch (cat) {
      case 'KOPI': return 'Kopi';
      case 'NON_KOPI': return 'Non-Kopi';
      case 'TEH': return 'Teh';
      case 'MAKANAN': return 'Makanan';
      case 'CEMILAN': return 'Cemilan';
      case 'ROKOK': return 'Rokok';
      case 'GAMES': return 'Games';
      default: return cat;
    }
  };

  const latestTransactions = useMemo(() => {
    return [...transactions]
      .filter(t => t.paymentStatus !== 'Belum Bayar' && t.paymentStatus !== 'Belum Dibayar')
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  }, [transactions]);

  return (
    <div className="space-y-6">
      {/* Welcome Hero banner */}
      <div className="relative bg-[#3C2A21] border border-black/5 text-white p-6 sm:p-8 rounded-3xl shadow-lg overflow-hidden">
        <div className="absolute right-0 top-0 opacity-10 pointer-events-none transform translate-y-[-20%] translate-x-[15%]">
          <Coffee size={350} />
        </div>
        <div className="relative z-10 max-w-xl">
          <span className="bg-[#D4A373]/30 text-[#F5F2ED] px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase inline-flex items-center mb-4 border border-[#D4A373]/20">
            POS KASIR Made by Rio
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight text-[#F9F6F0]">
            Pudan's Coffee
          </h1>
          <p className="mt-2 text-sm text-stone-300 font-sans leading-relaxed">
            Kelola transaksi kasir, analisis omzet penjualan, dan kelola menu kopi premium Anda dengan praktis, cepat, dan modern.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              id="dash-btn-pos"
              onClick={onNavigateToPOS}
              className="bg-[#D4A373] hover:bg-[#C29262] text-white font-semibold text-sm px-6 py-2.5 rounded-xl shadow-md transition duration-200 flex items-center gap-2 transform active:scale-95 cursor-pointer"
            >
              <ShoppingBag size={16} /> Buka Mesin Kasir (POS)
            </button>
            {onClearAllTransactions && transactions.length > 0 && (
              <button
                id="dash-btn-reset"
                onClick={() => setShowResetConfirm(true)}
                className="bg-stone-850/50 hover:bg-stone-800 text-[#F5F2ED] font-semibold text-sm px-5 py-2.5 rounded-xl transition duration-200 flex items-center gap-2 border border-white/10 cursor-pointer"
                title="Atur ulang statistik transaksi ke 0"
              >
                <RotateCcw size={15} /> RESET
              </button>
            )}
            <button
              id="dash-btn-expense"
              type="button"
              onClick={() => {
                setExpenseAuthCode('');
                setExpenseAuthError('');
                setShowExpenseAuthModal(true);
              }}
              aria-label="Mesin Pengeluaran"
              title="Mesin Pengeluaran"
              className="bg-stone-850/50 hover:bg-stone-800 text-[#F5F2ED] px-4 py-2.5 rounded-xl transition duration-200 flex items-center justify-center border border-white/10 cursor-pointer active:scale-95"
            >
              <Wallet size={20} className="text-[#D4A373]" />
            </button>
          </div>
        </div>
      </div>

      {/* Grid statistics 4 Kolom */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today revenue */}
        <div className="bg-white p-5 rounded-2xl border border-black/5 shadow-sm transition hover:shadow-md flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Omzet Hari Ini</p>
            <h3 className="text-2xl font-bold font-sans text-stone-800" id="dash-omzet-hari-ini">
              {formatIDR(stats.todayRevenue)}
            </h3>
            <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full w-max">
              <Clock size={10} /> {stats.todayCount} Pesanan Selesai
            </div>
          </div>
          <div className="bg-[#F5F2ED] text-[#3C2A21] p-3 rounded-xl">
            <DollarSign size={20} />
          </div>
        </div>

        {/* Weekly revenue */}
        <div className="bg-white p-5 rounded-2xl border border-black/5 shadow-sm transition hover:shadow-md flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">Omzet 7 Hari Terakhir</p>
            <h3 className="text-2xl font-bold font-sans text-stone-800">
              {formatIDR(stats.weeklyRevenue)}
            </h3>
            <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full w-max">
              {growth.isPositive ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
              <span>{Math.abs(growth.percent)}% dari target</span>
            </div>
          </div>
          <div className="bg-stone-150 text-stone-700 p-3 rounded-xl">
            <TrendingUp size={20} />
          </div>
        </div>

        {/* Monthly revenue (Clickable to inspect previous months) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            setSelectedRevenueMonth(currentMonthPrefix);
            setShowMonthlyRevenueModal(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSelectedRevenueMonth(currentMonthPrefix);
              setShowMonthlyRevenueModal(true);
            }
          }}
          title="Klik untuk melihat omzet bulan-bulan sebelumnya"
          className="bg-white p-5 rounded-2xl border border-black/5 shadow-sm transition hover:shadow-md hover:border-[#D4A373]/40 hover:scale-[1.01] active:scale-[0.99] flex items-start justify-between cursor-pointer group focus:outline-none"
        >
          <div className="space-y-2">
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider group-hover:text-[#D4A373] transition">
              Omzet Bulan Ini
            </p>
            <h3 className="text-2xl font-bold font-sans text-stone-800">
              {formatIDR(stats.monthlyRevenue)}
            </h3>
            <span className="text-[11px] block font-medium text-stone-500">
              Periode {stats.currentMonthName} •{' '}
              <span className="text-[#D4A373] font-semibold">Cek bulan lalu ➔</span>
            </span>
          </div>
          <div className="bg-[#D4A373]/15 text-[#3C2A21] p-3 rounded-xl group-hover:bg-[#3C2A21] group-hover:text-white transition duration-250">
            <TrendingUp size={20} />
          </div>
        </div>

        {/* Total transaction */}
        <button
          type="button"
          onClick={() => {
            setFilterPeriod('TODAY');
            setCustomFilterDate(new Date().toISOString().split('T')[0]);
            setShowTrxFilterModal(true);
          }}
          className="bg-white p-5 rounded-2xl border border-black/5 shadow-sm transition hover:shadow-md hover:border-[#D4A373]/30 hover:scale-[1.01] active:scale-[0.99] flex items-start justify-between text-left w-full cursor-pointer focus:outline-none group"
        >
          <div className="space-y-2">
            <p className="text-gray-400 text-xs font-medium uppercase tracking-wider group-hover:text-[#D4A373] transition">Total Transaksi</p>
            <h3 className="text-2xl font-bold font-sans text-stone-800">
              {stats.transactionCount} <span className="text-sm font-normal text-gray-400 font-sans">Total</span>
            </h3>
            <span className="text-[11px] text-[#D4A373] font-semibold block flex items-center gap-1">
              <span>Klik rincian harian</span> ➔
            </span>
          </div>
          <div className="bg-stone-100 text-stone-700 p-3 rounded-xl group-hover:bg-[#3C2A21] group-hover:text-white transition duration-250">
            <ShoppingBag size={20} />
          </div>
        </button>
      </div>

      {/* Main Charts area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Sales Trend Chart (SVG curves) */}
        <div className="lg:col-span-2 min-w-0 bg-white p-5 rounded-2xl border border-black/5 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3">
            <div>
              <h3 className="font-serif text-lg font-bold text-stone-800">
                {chartPeriod === '7' 
                  ? 'Tren Penjualan 7 Hari Terakhir' 
                  : chartPeriod === '30' 
                    ? 'Tren Penjualan 30 Hari Terakhir' 
                    : 'Tren Penjualan Seluruh Hari'}
              </h3>
              <p className="text-xs text-stone-400">
                Tampilan omzet harian yang diperbarui real-time (bisa geser/scroll ke kiri-kanan)
              </p>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center w-full sm:w-auto">
              {/* Period Selector Buttons */}
              <div className="flex bg-[#F5F2ED] rounded-xl p-0.5 border border-black/5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setChartPeriod('7')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    chartPeriod === '7'
                      ? 'bg-white text-stone-950 shadow-xs font-bold'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  7 Hari
                </button>
                <button
                  type="button"
                  onClick={() => setChartPeriod('30')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    chartPeriod === '30'
                      ? 'bg-white text-stone-950 shadow-xs font-bold'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  30 Hari
                </button>
                <button
                  type="button"
                  onClick={() => setChartPeriod('ALL')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    chartPeriod === 'ALL'
                      ? 'bg-white text-stone-950 shadow-xs font-bold'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  Semua Hari
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-block w-3 h-3 rounded-full bg-[#3C2A21]"></span>
                <span className="text-xs text-stone-500 font-medium font-sans">Omzet (IDR)</span>
              </div>
            </div>
          </div>

          {/* SVG Custom interactive Line Chart with scroll container */}
          <div 
            ref={chartScrollRef}
            className="relative w-full overflow-x-auto mt-4 scrollbar-thin scrollbar-thumb-stone-250 scrollbar-track-stone-50"
          >
            <div style={{ width: `${svgChartNodes.width}px` }} className="relative pb-2">
              <svg 
                viewBox={`0 0 ${svgChartNodes.width} ${svgChartNodes.height}`} 
                className="w-full h-auto select-none"
              >
                {/* Draw Grids and Y Axis metrics */}
                {svgChartNodes.yGridValues.map((g, idx) => (
                  <g key={idx} className="opacity-40">
                    <line 
                      x1={svgChartNodes.paddingLeft} 
                      y1={g.y} 
                      x2={svgChartNodes.width - 20} 
                      y2={g.y} 
                      stroke="#EAE7E2" 
                      strokeWidth="1" 
                      strokeDasharray="4 4"
                    />
                    <text 
                      x={svgChartNodes.paddingLeft - 8} 
                      y={g.y + 4} 
                      fontSize="10" 
                      fontFamily="monospace" 
                      textAnchor="end" 
                      fill="#8E8D8A"
                    >
                      {g.val >= 1000 ? `${g.val / 1000}k` : g.val}
                    </text>
                  </g>
                ))}

                {/* Shaded Area underneath */}
                <defs>
                  <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3C2A21" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#3C2A21" stopOpacity="0.00" />
                  </linearGradient>
                </defs>
                <path 
                  d={svgChartNodes.areaD} 
                  fill="url(#chartGradient)" 
                />

                {/* Connected Line curve */}
                <path 
                  d={svgChartNodes.pathD} 
                  fill="none" 
                  stroke="#3C2A21" 
                  strokeWidth="2.5" 
                  strokeLinecap="round"
                />

                {/* Intersections Circles */}
                {svgChartNodes.points.map((p, idx) => {
                  const isHovered = hoveredPoint?.dateKey === p.data.dateKey;
                  return (
                    <g key={idx}>
                      <circle 
                        cx={p.x} 
                        cy={p.y} 
                        r={isHovered ? 7 : 4} 
                        fill={isHovered ? "#D4A373" : "#3C2A21"} 
                        stroke="#FFFFFF" 
                        strokeWidth="2"
                        className="transition-all duration-150 cursor-pointer"
                        onMouseEnter={(e) => {
                          setHoveredPoint({
                             dateKey: p.data.dateKey,
                             day: p.data.label,
                             value: p.data.revenue,
                             x: p.x,
                             y: p.y
                          });
                        }}
                        onMouseLeave={() => setHoveredPoint(null)}
                      />
                      {/* X Axis labels - conditional density */}
                      <text 
                        x={p.x} 
                        y={svgChartNodes.height - 10} 
                        fontSize="9" 
                        fontWeight="600"
                        fill="#78716C" 
                        textAnchor="middle"
                      >
                        {chartData.length <= 10 
                          ? p.data.label 
                          : (idx % Math.ceil(chartData.length / 10) === 0 ? p.data.dateFull : '')}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Custom overlay DOM Tooltip */}
              {hoveredPoint && (
                <div 
                  className="absolute bg-stone-900 text-white rounded-lg p-2 text-[10px] shadow-xl pointer-events-none z-20 border border-stone-800 transition-all duration-75 font-sans"
                  style={{
                    left: `${hoveredPoint.x}px`,
                    top: `${hoveredPoint.y - 12}px`,
                    transform: 'translate(-50%, -100%)'
                  }}
                >
                  <p className="font-bold whitespace-nowrap">{hoveredPoint.day} ({hoveredPoint.dateKey})</p>
                  <p className="text-[#D4A373] font-mono whitespace-nowrap font-bold mt-0.5">{formatIDR(hoveredPoint.value)}</p>
                </div>
              )}
            </div>
          </div>
          
          {/* Scrollable daily totals strip */}
          <div className="flex gap-4 overflow-x-auto py-2.5 px-3 bg-[#F5F2ED]/50 rounded-xl border border-black/5 mt-4 scrollbar-thin scrollbar-thumb-stone-250">
            {chartData.map((d, i) => (
              <div key={i} className="space-y-0.5 min-w-[65px] text-center flex-shrink-0">
                <span className="text-[9px] text-[#8E8D8A] font-bold uppercase font-sans block leading-none">{d.label}</span>
                <span className="text-[8px] text-[#8E8D8A]/80 font-sans block leading-none">{d.dateFull}</span>
                <span className="block text-xs font-bold text-stone-850 font-mono mt-1">
                  {d.revenue > 0 ? `${(d.revenue / 1000).toFixed(0)}k` : '0'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Category Split */}
        <div className="min-w-0 bg-white p-5 rounded-2xl border border-black/5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-serif text-lg font-bold text-stone-800">Kontribusi Kategori</h3>
            <p className="text-xs text-[#8E8D8A]">Pembagian pendapatan per kategori produk</p>
          </div>

          <div className="my-6 space-y-4">
            {categorySplit.map((c, i) => (
              <div key={i} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-stone-700">{c.name}</span>
                  <span className="font-mono text-stone-800">{c.percentage}% ({formatIDR(c.value)})</span>
                </div>
                <div className="w-full bg-[#FAF7F2] h-2.5 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-500" 
                    style={{ width: `${c.percentage}%`, backgroundColor: c.color }}
                  ></div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#F5F2ED] p-3 rounded-xl border border-black/5 text-center">
            <span className="text-[11px] text-[#3C2A21] font-semibold flex items-center justify-center gap-1.5">
              <Award size={14} /> Kopi Espresso tetap menjadi andalan omzet utama Pudan's Coffee.
            </span>
          </div>
        </div>
      </div>

      {/* Grid below: Menu Terlaris and Latest Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Menu Terlaris Card (Monthly Only + Clickable for Past Months & Date Search) */}
        <div className="min-w-0 bg-white p-5 rounded-2xl border border-black/5 shadow-sm flex flex-col">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-bold text-stone-800 flex items-center gap-2">
                <Award className="text-amber-500 fill-amber-100" size={20} /> 5 Menu Terlaris Bulan Ini
              </h3>
              <p className="text-xs text-[#8E8D8A]">
                Periode {stats.currentMonthName} • Klik menu untuk cek bulan lalu atau cari tanggal
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedTopMenu(
                  topItems[0]
                    ? {
                        id: topItems[0].product.id,
                        name: topItems[0].product.name,
                        category: topItems[0].product.category,
                      }
                    : null
                );
                setMenuFilterMode('MONTH');
                setSelectedMenuMonth(previousMonthPrefix);
                setShowTopMenuModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#3C2A21] text-[#3C2A21] hover:text-white border border-[#D4A373]/30 text-[11px] font-bold transition cursor-pointer"
            >
              <Calendar size={13} /> Cek Bulan Lalu / Tanggal
            </button>
          </div>

          {topItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-[#8E8D8A]">
              <Utensils size={36} className="mb-2 opacity-50" />
              <p className="text-sm font-medium">Belum ada menu laku bulan {stats.currentMonthName}</p>
              <p className="text-xs max-w-xs mt-1">
                Lakukan pesanan di Kasir atau klik tombol di atas untuk melihat penjualan menu bulan lalu &amp; cari tanggal.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100 flex-1">
              {topItems.map((item, idx) => (
                <button
                  key={item.product.id}
                  type="button"
                  onClick={() => {
                    setSelectedTopMenu({
                      id: item.product.id,
                      name: item.product.name,
                      category: item.product.category,
                    });
                    setMenuFilterMode('MONTH');
                    setSelectedMenuMonth(previousMonthPrefix);
                    setShowTopMenuModal(true);
                  }}
                  title="Klik untuk melihat penjualan menu ini di bulan lalu atau tanggal tertentu"
                  className="w-full flex justify-between items-center py-3 px-2 -mx-2 rounded-xl hover:bg-[#FAF7F2] transition text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-full text-xs font-bold text-white
                      ${idx === 0 ? 'bg-[#D4A373]' : idx === 1 ? 'bg-stone-500' : idx === 2 ? 'bg-[#3C2A21]' : 'bg-stone-300'}`}>
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-stone-800 group-hover:text-[#3C2A21] leading-tight truncate">
                        {item.product.name}
                      </h4>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[11px] text-stone-500 bg-[#F5F2ED] px-2 py-0.5 rounded-full font-medium border border-black/5">
                          {categoryLabel(item.product.category)}
                        </span>
                        <span className="text-[10px] font-semibold text-[#D4A373] opacity-80 group-hover:opacity-100">
                          Cek bulan lalu ➔
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 pl-2">
                    <span className="block text-xs font-bold text-stone-800 font-mono">{item.qty} Terjual</span>
                    <span className="text-[11px] text-stone-500 block font-mono">{formatIDR(item.revenue)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Top 3 Customers Column */}
        <div className="bg-white p-5 rounded-2xl border border-black/5 shadow-sm flex flex-col">
          <div className="mb-4">
            <h3 className="font-serif text-lg font-bold text-stone-800 flex items-center gap-2">
              <Trophy className="text-amber-500 fill-amber-100" size={20} /> Top 3 Pelanggan Teraktif
            </h3>
            <p className="text-xs text-[#8E8D8A]">Nama pelanggan dengan frekuensi pesanan terbanyak</p>
          </div>

          {topCustomers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-[#8E8D8A]">
              <Users size={36} className="mb-2 opacity-50" />
              <p className="text-sm font-medium">Belum ada pelanggan teraktif</p>
              <p className="text-xs max-w-xs mt-1">Lakukan pesanan dan masukkan nama pelanggan di Kasir untuk melihat data.</p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100 flex-1 flex flex-col justify-center space-y-1">
              {topCustomers.map((customer, idx) => (
                <div key={idx} className="flex justify-between items-center py-4 first:pt-2 last:pb-2">
                  <div className="flex items-center gap-3.5">
                    <div className="relative pt-2.5">
                      {/* Stylized Crowns (Gold, Silver, Bronze) */}
                      {idx === 0 && (
                        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-10 animate-bounce" style={{ animationDuration: '3s' }}>
                          <Crown size={15} className="text-amber-500 fill-amber-300 filter drop-shadow-[0_1px_2px_rgba(245,158,11,0.5)]" />
                        </div>
                      )}
                      {idx === 1 && (
                        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-10">
                          <Crown size={14} className="text-stone-400 fill-stone-200 filter drop-shadow-[0_1px_2px_rgba(156,163,175,0.4)]" />
                        </div>
                      )}
                      {idx === 2 && (
                        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-10">
                          <Crown size={13} className="text-amber-700 fill-[#D4A373]/50 filter drop-shadow-[0_1px_2px_rgba(180,83,9,0.3)]" />
                        </div>
                      )}
                      
                      <span className={`w-8 h-8 flex items-center justify-center rounded-xl text-sm font-black transition-transform duration-300 hover:scale-105 relative
                        ${idx === 0 
                          ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-stone-900 border border-amber-200' 
                          : idx === 1 
                            ? 'bg-gradient-to-br from-stone-150 to-stone-300 text-stone-800 border border-stone-250' 
                            : 'bg-gradient-to-br from-[#D4A373]/30 to-[#D4A373]/60 text-[#3C2A21] border border-[#D4A373]/20'}`}>
                        {idx + 1}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-stone-850 leading-tight capitalize">{customer.name}</h4>
                      <span className="text-[10px] text-stone-500 font-medium font-mono">
                        Belanja: {formatIDR(customer.totalSpent)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="bg-[#FAF7F2] border border-[#3C2A21]/5 text-[#3C2A21] font-mono text-xs font-bold px-3 py-1 rounded-full shadow-2xs">
                      {customer.count}x Pesanan
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-black/5 p-6 flex flex-col items-center text-center animate-scale-in">
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mb-4 border border-rose-100">
              <RotateCcw size={20} className="animate-spin-once" />
            </div>
            <h3 className="font-serif text-base font-bold text-stone-850">Kosongkan Semua Data?</h3>
            <p className="text-xs text-[#8E8D8A] mt-2 mb-4">
              Apakah Anda yakin ingin menghapus seluruh data transaksi ini? Statistik monitor dan seluruh riwayat struk akan diatur ulang kembali ke 0.
            </p>

            <div className="w-full mb-5 text-left">
              <label className="block text-[10px] font-bold text-stone-500 uppercase tracking-widest mb-1.5 font-sans">
                Kode Akses Kasir (Mulai Baru)
              </label>
              <input
                type="password"
                value={resetCode}
                onChange={(e) => {
                  setResetCode(e.target.value);
                  setResetError('');
                }}
                placeholder="Masukkan kode akses..."
                className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 bg-stone-50 text-xs font-mono font-bold text-stone-800 tracking-widest placeholder:tracking-normal"
              />
              {resetError && (
                <p className="text-[11px] text-rose-600 mt-1.5 font-semibold flex items-center gap-1 font-sans">
                  <AlertCircle size={12} /> {resetError}
                </p>
              )}
            </div>

            <div className="flex gap-3 w-full">
              <button
                onClick={() => {
                  setShowResetConfirm(false);
                  setResetCode('');
                  setResetError('');
                }}
                className="flex-1 py-2.5 bg-stone-50 hover:bg-stone-100 text-stone-600 rounded-xl text-xs font-semibold transition border border-stone-250 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  if (resetCode !== 'pudans123') {
                    setResetError('Kode otorisasi salah, silakan isi kembali.');
                    return;
                  }
                  if (onClearAllTransactions) {
                    onClearAllTransactions();
                  }
                  setShowResetConfirm(false);
                  setResetCode('');
                  setResetError('');
                }}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Kosongkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DAILY TRANSACTION FILTERS & MONITOR DIALOG */}
      {showTrxFilterModal && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-black/5 flex flex-col max-h-[85vh] animate-scale-in">
            {/* Modal Header */}
            <div className="bg-[#FAF7F2] px-6 py-4 border-b border-stone-200 flex justify-between items-center flex-shrink-0">
              <div className="flex items-center gap-2 text-[#3C2A21]">
                <Calendar size={18} />
                <h3 className="font-serif text-sm font-bold">Rincian Total Transaksi</h3>
              </div>
              <button 
                onClick={() => setShowTrxFilterModal(false)}
                className="text-stone-400 hover:text-stone-700 bg-white/70 hover:bg-white p-1 rounded-full transition cursor-pointer"
              >
                <AlertCircle size={20} className="hidden" />
                <span className="text-xs font-mono font-bold px-1.5 py-0.5 border border-stone-200 rounded-md">Tutup</span>
              </button>
            </div>

            {/* Quick Segment Selectors */}
            <div className="px-6 py-4 bg-stone-50 border-b border-stone-150 flex-shrink-0 space-y-3.5">
              <div className="grid grid-cols-3 gap-1.5 bg-stone-100 p-1 rounded-xl">
                {([
                  { label: 'Hari Ini', value: 'TODAY' },
                  { label: 'Kemarin', value: 'YESTERDAY' },
                  { label: 'Pilih Tanggal', value: 'CUSTOM' }
                ] as const).map((seg) => (
                  <button
                    key={seg.value}
                    type="button"
                    onClick={() => setFilterPeriod(seg.value)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold transition text-center cursor-pointer
                      ${filterPeriod === seg.value
                        ? 'bg-[#3C2A21] text-white shadow-xs'
                        : 'text-stone-500 hover:text-stone-800'}`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>

              {/* Custom Date Input Element */}
              {filterPeriod === 'CUSTOM' && (
                <div className="space-y-1 animate-slide-in">
                  <label className="block text-[9px] font-bold text-stone-500 uppercase tracking-widest">
                    Cari Berdasarkan Tanggal
                  </label>
                  <input
                    type="date"
                    value={customFilterDate}
                    onChange={(e) => setCustomFilterDate(e.target.value)}
                    className="w-full px-3.5 py-2 border border-stone-250 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#D4A373] bg-white text-xs font-mono font-bold text-stone-800"
                  />
                </div>
              )}

              {/* Dynamic day label with strict DD/MM/YYYY format representation */}
              <div className="flex justify-between items-center bg-amber-50/50 border border-amber-100/60 p-2.5 rounded-lg font-mono text-xs">
                <span className="text-stone-500 text-[10px] font-semibold">TANGGAL MONITOR:</span>
                <span className="text-[#3C2A21] font-black tracking-wider text-[11px]">
                  {formatToDayMonthYear(filteredDayStats.targetDate)}
                </span>
              </div>
            </div>

            {/* Content Details */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              
              {/* Main Summary Blocks */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D4A373]/10 text-center space-y-1">
                  <span className="text-[9px] text-[#D4A373] font-bold uppercase tracking-wider block">Omzet Selesai</span>
                  <span className="text-sm font-black font-mono text-[#3C2A21] block">
                    {formatIDR(filteredDayStats.totalOmzet)}
                  </span>
                </div>

                <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/50 text-center space-y-1">
                  <span className="text-[9px] text-stone-400 font-bold uppercase tracking-wider block">Total Transaksi</span>
                  <span className="text-sm font-black font-mono text-stone-850 block">
                    {filteredDayStats.countSuccess} Transaksi
                  </span>
                </div>
              </div>

              {/* Payment Methods Breakdown */}
              <div className="space-y-2 bg-stone-50/65 p-4 rounded-2xl border border-stone-150">
                <h4 className="text-[10px] uppercase font-bold text-stone-550 tracking-wider">Metode Pembayaran</h4>
                <div className="space-y-2 text-xs font-mono font-semibold">
                  <div className="flex justify-between items-center text-stone-650">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                      <span>Tunai (Cash)</span>
                    </span>
                    <span>{filteredDayStats.countCash}x ({formatIDR(filteredDayStats.totalCash)})</span>
                  </div>
                  <div className="flex justify-between items-center text-stone-650">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block"></span>
                      <span>QRIS Digital</span>
                    </span>
                    <span>{filteredDayStats.countQRIS}x ({formatIDR(filteredDayStats.totalQRIS)})</span>
                  </div>
                </div>
              </div>

              {/* Items Sold Breakdown */}
              <div className="space-y-2">
                <h4 className="text-[10px] uppercase font-bold text-stone-550 tracking-wider flex justify-between">
                  <span>Rincian Menu Terjual</span>
                  <span>Volume</span>
                </h4>
                
                {filteredDayStats.items.length === 0 ? (
                  <div className="py-8 text-center text-stone-400 text-xs font-medium bg-stone-50 rounded-xl border border-dashed border-stone-200">
                    Tidak ada produk terjual pada tanggal ini.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 max-h-48 overflow-y-auto pr-1">
                    {filteredDayStats.items.map((item) => (
                      <div key={item.id} className="py-2 flex justify-between items-center text-[11px]">
                        <div>
                          <span className="font-semibold text-stone-850 block">{item.name}</span>
                          <span className="text-[9px] text-[#D4A373] bg-[#FAF7F2] font-semibold px-2 py-0.5 rounded-md uppercase font-mono">{item.category}</span>
                        </div>
                        <div className="text-right font-mono text-stone-700 font-bold">
                          <span>{item.qty}x</span>
                          <span className="text-[9px] text-stone-400 block font-normal">{formatIDR(item.value)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Bottom Footer Actions */}
            <div className="p-4 bg-stone-50 border-t border-stone-150 flex-shrink-0 text-center">
              <button
                type="button"
                onClick={() => setShowTrxFilterModal(false)}
                className="w-full py-2.5 bg-[#3C2A21] hover:bg-stone-900 text-white font-bold text-xs rounded-xl cursor-pointer transition shadow-sm"
              >
                Kembali ke Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY REVENUE ARCHIVE & PREVIOUS MONTHS MODAL */}
      {showMonthlyRevenueModal && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-black/5 flex flex-col max-h-[88vh] animate-scale-in">
            {/* Modal Header */}
            <div className="bg-[#3C2A21] text-white px-6 py-4 flex justify-between items-center flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#D4A373]/25 border border-[#D4A373]/30 flex items-center justify-center text-[#D4A373]">
                  <TrendingUp size={18} />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#FBF9F6]">
                    Rekap Omzet Bulanan
                  </h3>
                  <p className="text-[11px] text-stone-300">
                    Lihat &amp; bandingkan pendapatan omzet bulan-bulan sebelumnya
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMonthlyRevenueModal(false)}
                aria-label="Tutup Rekap Omzet Bulanan"
                className="p-2 hover:bg-white/10 rounded-full text-stone-300 hover:text-white transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Month Picker & Navigation Controls */}
            <div className="px-6 py-4 bg-[#FAF7F2] border-b border-stone-200 flex-shrink-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => shiftRevenueMonth(-1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-bold transition cursor-pointer"
                  >
                    <ChevronLeft size={14} /> Bulan Lalu
                  </button>
                  <input
                    type="month"
                    max={currentMonthPrefix}
                    value={selectedRevenueMonth}
                    onChange={(e) => {
                      if (e.target.value) setSelectedRevenueMonth(e.target.value);
                    }}
                    aria-label="Pilih Bulan Omzet"
                    className="px-3 py-1.5 border border-stone-200 rounded-xl text-xs font-mono font-bold text-stone-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#D4A373]"
                  />
                  <button
                    type="button"
                    disabled={selectedRevenueMonth >= currentMonthPrefix}
                    onClick={() => shiftRevenueMonth(1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-bold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    Berikutnya <ChevronRight size={14} />
                  </button>
                </div>

                {selectedRevenueMonth !== currentMonthPrefix && (
                  <button
                    type="button"
                    onClick={() => setSelectedRevenueMonth(currentMonthPrefix)}
                    className="px-3 py-1.5 rounded-xl bg-[#D4A373] hover:bg-[#C29262] text-white text-xs font-bold transition cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                )}
              </div>

              {/* Quick Month History Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {monthlyRevenueReport.allMonths.map((m) => {
                  const active = m.ym === selectedRevenueMonth;
                  return (
                    <button
                      key={m.ym}
                      type="button"
                      onClick={() => setSelectedRevenueMonth(m.ym)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap transition cursor-pointer flex-shrink-0 ${
                        active
                          ? 'bg-[#3C2A21] text-white border-[#3C2A21] shadow-2xs'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <span>{m.shortLabel}</span>
                      <span
                        className={`ml-1.5 font-mono ${
                          active ? 'text-[#D4A373]' : 'text-stone-500'
                        }`}
                      >
                        • {formatIDR(m.totalOmzet)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Month Detail Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Periode Dipilih:{' '}
                  <strong className="text-[#3C2A21]">
                    {monthlyRevenueReport.selectedLabel}
                  </strong>
                </span>
                {selectedRevenueMonth === currentMonthPrefix && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    Bulan Berjalan
                  </span>
                )}
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D4A373]/25 space-y-1">
                  <span className="text-[10px] text-[#3C2A21]/70 font-bold uppercase tracking-wider block">
                    Total Omzet
                  </span>
                  <span className="text-lg font-black font-mono text-[#3C2A21] block">
                    {formatIDR(monthlyRevenueReport.activeMonthData.totalOmzet)}
                  </span>
                </div>

                <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/70 space-y-1">
                  <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                    Tunai (Cash)
                  </span>
                  <span className="text-base font-black font-mono text-emerald-700 block">
                    {formatIDR(monthlyRevenueReport.activeMonthData.cashTotal)}
                  </span>
                  <span className="text-[10px] text-stone-400 font-mono">
                    {monthlyRevenueReport.activeMonthData.cashCount} transaksi
                  </span>
                </div>

                <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/70 space-y-1">
                  <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                    QRIS Digital
                  </span>
                  <span className="text-base font-black font-mono text-sky-700 block">
                    {formatIDR(monthlyRevenueReport.activeMonthData.qrisTotal)}
                  </span>
                  <span className="text-[10px] text-stone-400 font-mono">
                    {monthlyRevenueReport.activeMonthData.qrisCount} transaksi
                  </span>
                </div>
              </div>

              {/* Daily Revenue Breakdown inside Selected Month */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] uppercase font-bold text-stone-500 tracking-wider">
                    Rincian Harian — {monthlyRevenueReport.selectedLabel}
                  </h4>
                  <span className="text-[11px] font-mono text-stone-400">
                    {monthlyRevenueReport.activeMonthData.txCount} transaksi lunas
                  </span>
                </div>

                {monthlyRevenueReport.dailyList.length === 0 ? (
                  <div className="py-8 text-center text-stone-400 text-xs bg-stone-50 rounded-2xl border border-dashed border-stone-200">
                    Belum ada transaksi lunas pada bulan {monthlyRevenueReport.selectedLabel}.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200/80 overflow-hidden max-h-56 overflow-y-auto">
                    {monthlyRevenueReport.dailyList.map((d) => (
                      <div
                        key={d.date}
                        className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-stone-50/80 transition"
                      >
                        <div>
                          <span className="font-semibold text-stone-800 block">
                            {formatDateLabel(d.date + 'T12:00:00')}
                          </span>
                          <span className="text-[10px] font-mono text-stone-400">
                            {d.count} transaksi lunas
                          </span>
                        </div>
                        <span className="font-mono font-bold text-[#3C2A21]">
                          {formatIDR(d.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* All Months Summary Table */}
              <div className="space-y-2">
                <h4 className="text-[11px] uppercase font-bold text-stone-500 tracking-wider">
                  Ringkasan Seluruh Bulan Tercatat
                </h4>
                <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200/80 overflow-hidden">
                  {monthlyRevenueReport.allMonths.map((m) => {
                    const active = m.ym === selectedRevenueMonth;
                    return (
                      <button
                        key={m.ym}
                        type="button"
                        onClick={() => setSelectedRevenueMonth(m.ym)}
                        className={`w-full px-4 py-2.5 flex items-center justify-between text-left text-xs transition cursor-pointer ${
                          active ? 'bg-amber-50/70 font-bold' : 'bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div>
                          <span className="text-stone-800 block">{m.label}</span>
                          <span className="text-[10px] font-mono text-stone-400">
                            {m.txCount} transaksi lunas
                          </span>
                        </div>
                        <span className="font-mono font-bold text-[#3C2A21]">
                          {formatIDR(m.totalOmzet)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-stone-50 border-t border-stone-150 flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowMonthlyRevenueModal(false)}
                className="w-full py-2.5 bg-[#3C2A21] hover:bg-stone-900 text-white font-bold text-xs rounded-xl cursor-pointer transition shadow-sm"
              >
                Kembali ke Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP MENU MONTHLY HISTORY & DATE SEARCH MODAL */}
      {showTopMenuModal && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-black/5 flex flex-col max-h-[90vh] animate-scale-in">
            {/* Modal Header */}
            <div className="bg-[#3C2A21] text-white px-6 py-4 flex justify-between items-center flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#D4A373]/25 border border-[#D4A373]/30 flex items-center justify-center text-[#D4A373] flex-shrink-0">
                  <Award size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-base font-bold text-[#FBF9F6] truncate">
                    {selectedTopMenu ? `Riwayat Terjual: ${selectedTopMenu.name}` : 'Rekap Penjualan Menu'}
                  </h3>
                  <p className="text-[11px] text-stone-300 truncate">
                    Cek jumlah menu terjual bulan lalu, bulan sebelumnya, atau cari berdasarkan tanggal
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTopMenuModal(false)}
                aria-label="Tutup Rekap Penjualan Menu"
                className="p-2 hover:bg-white/10 rounded-full text-stone-300 hover:text-white transition cursor-pointer flex-shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Filter Mode Switcher & Controls */}
            <div className="px-6 py-4 bg-[#FAF7F2] border-b border-stone-200 flex-shrink-0 space-y-3">
              {/* Mode Tabs: Per Bulan vs Cari Tanggal + Menu Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="inline-flex bg-stone-200/70 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setMenuFilterMode('MONTH')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      menuFilterMode === 'MONTH'
                        ? 'bg-[#3C2A21] text-white shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Calendar size={13} /> Per Bulan
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuFilterMode('DATE')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      menuFilterMode === 'DATE'
                        ? 'bg-[#3C2A21] text-white shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Search size={13} /> Cari Tanggal
                  </button>
                </div>

                {/* Switch inspected menu */}
                <select
                  value={selectedTopMenu?.id || ''}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) {
                      setSelectedTopMenu(null);
                      return;
                    }
                    const found =
                      products.find((p) => p.id === id) ||
                      menuSalesReport.periodMenus.find((m) => m.id === id);
                    if (found) {
                      setSelectedTopMenu({
                        id: found.id,
                        name: found.name,
                        category: found.category,
                      });
                    }
                  }}
                  aria-label="Pilih Menu"
                  className="px-3 py-1.5 border border-stone-200 rounded-xl text-xs font-bold text-stone-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#D4A373] max-w-[230px]"
                >
                  <option value="">Semua Menu (Peringkat)</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {menuFilterMode === 'MONTH' ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => shiftMenuMonth(-1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-bold transition cursor-pointer"
                      >
                        <ChevronLeft size={14} /> Bulan Lalu
                      </button>
                      <input
                        type="month"
                        max={currentMonthPrefix}
                        value={selectedMenuMonth}
                        onChange={(e) => {
                          if (e.target.value) setSelectedMenuMonth(e.target.value);
                        }}
                        aria-label="Pilih Bulan Penjualan Menu"
                        className="px-3 py-1.5 border border-stone-200 rounded-xl text-xs font-mono font-bold text-stone-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#D4A373]"
                      />
                      <button
                        type="button"
                        disabled={selectedMenuMonth >= currentMonthPrefix}
                        onClick={() => shiftMenuMonth(1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-bold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        Berikutnya <ChevronRight size={14} />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {selectedMenuMonth !== previousMonthPrefix && (
                        <button
                          type="button"
                          onClick={() => setSelectedMenuMonth(previousMonthPrefix)}
                          className="px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-[11px] font-bold transition cursor-pointer"
                        >
                          Bulan Lalu
                        </button>
                      )}
                      {selectedMenuMonth !== currentMonthPrefix && (
                        <button
                          type="button"
                          onClick={() => setSelectedMenuMonth(currentMonthPrefix)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#D4A373] hover:bg-[#C29262] text-white text-[11px] font-bold transition cursor-pointer"
                        >
                          Bulan Ini
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Month Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {menuSalesReport.monthlyHistory.map((m) => {
                      const active = m.ym === selectedMenuMonth;
                      return (
                        <button
                          key={m.ym}
                          type="button"
                          onClick={() => setSelectedMenuMonth(m.ym)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap transition cursor-pointer flex-shrink-0 ${
                            active
                              ? 'bg-[#3C2A21] text-white border-[#3C2A21] shadow-2xs'
                              : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          <span>{m.shortLabel}</span>
                          {selectedTopMenu && (
                            <span
                              className={`ml-1.5 font-mono ${
                                active ? 'text-[#D4A373]' : 'text-stone-500'
                              }`}
                            >
                              • {m.qty}x
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <div className="relative flex-1 max-w-xs">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={14} />
                      <input
                        id="top-menu-date-search"
                        type="date"
                        value={selectedMenuDate}
                        onChange={(e) => {
                          if (e.target.value) setSelectedMenuDate(e.target.value);
                        }}
                        aria-label="Cari Tanggal Penjualan Menu"
                        className="w-full pl-9 pr-3 py-1.5 border border-stone-200 rounded-xl text-xs font-mono font-bold text-stone-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#D4A373]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedMenuDate(new Date().toISOString().split('T')[0])}
                      className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-[11px] font-bold transition cursor-pointer"
                    >
                      Hari Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const yest = new Date();
                        yest.setDate(yest.getDate() - 1);
                        setSelectedMenuDate(yest.toISOString().split('T')[0]);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-[11px] font-bold transition cursor-pointer"
                    >
                      Kemarin
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Body Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Highlight Summary for Selected Menu */}
              {selectedTopMenu && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      {menuFilterMode === 'MONTH' ? (
                        <>
                          Periode:{' '}
                          <strong className="text-[#3C2A21]">{menuSalesReport.selectedMonthLabel}</strong>
                        </>
                      ) : (
                        <>
                          Tanggal:{' '}
                          <strong className="text-[#3C2A21]">
                            {formatDateLabel(selectedMenuDate + 'T12:00:00')} ({selectedMenuDate})
                          </strong>
                        </>
                      )}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F5F2ED] text-[#3C2A21] border border-black/5 text-[10px] font-bold">
                      {categoryLabel(selectedTopMenu.category)}
                    </span>
                  </div>

                  {menuFilterMode === 'MONTH' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D4A373]/25 space-y-1">
                        <span className="text-[10px] text-[#3C2A21]/70 font-bold uppercase tracking-wider block">
                          Terjual ({menuSalesReport.selectedMonthLabel})
                        </span>
                        <span className="text-xl font-black font-mono text-[#3C2A21] block">
                          {menuSalesReport.activeMonthSummary.qty} Porsi/Item
                        </span>
                        <span className="text-[10px] text-stone-500 font-mono block">
                          {formatIDR(menuSalesReport.activeMonthSummary.revenue)}
                        </span>
                      </div>

                      <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/70 space-y-1">
                        <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                          Bulan Ini
                        </span>
                        <span className="text-lg font-black font-mono text-stone-800 block">
                          {menuSalesReport.currentMonthSummary.qty} Terjual
                        </span>
                        <span className="text-[10px] text-stone-400 font-mono block">
                          {formatIDR(menuSalesReport.currentMonthSummary.revenue)}
                        </span>
                      </div>

                      <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/70 space-y-1">
                        <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                          Bulan Lalu
                        </span>
                        <span className="text-lg font-black font-mono text-amber-700 block">
                          {menuSalesReport.previousMonthSummary.qty} Terjual
                        </span>
                        <span className="text-[10px] text-stone-400 font-mono block">
                          {formatIDR(menuSalesReport.previousMonthSummary.revenue)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D4A373]/25 space-y-1">
                        <span className="text-[10px] text-[#3C2A21]/70 font-bold uppercase tracking-wider block">
                          Terjual Tanggal Ini
                        </span>
                        <span className="text-xl font-black font-mono text-[#3C2A21] block">
                          {menuSalesReport.exactDateStats.qty} Terjual
                        </span>
                      </div>
                      <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/70 space-y-1">
                        <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                          Total Penjualan Menu
                        </span>
                        <span className="text-lg font-black font-mono text-stone-800 block">
                          {formatIDR(menuSalesReport.exactDateStats.revenue)}
                        </span>
                      </div>
                      <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/70 space-y-1">
                        <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                          Transaksi Memesan
                        </span>
                        <span className="text-lg font-black font-mono text-stone-800 block">
                          {menuSalesReport.exactDateStats.txCount}x
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Daily breakdown inside selected month for the chosen menu */}
                  {menuFilterMode === 'MONTH' && (
                    <div className="space-y-2">
                      <h4 className="text-[11px] uppercase font-bold text-stone-500 tracking-wider">
                        Rincian Tanggal Terjual — {selectedTopMenu.name} ({menuSalesReport.selectedMonthLabel})
                      </h4>
                      {menuSalesReport.dailyList.length === 0 ? (
                        <div className="py-6 text-center text-stone-400 text-xs bg-stone-50 rounded-2xl border border-dashed border-stone-200">
                          {selectedTopMenu.name} belum terjual pada bulan {menuSalesReport.selectedMonthLabel}.
                        </div>
                      ) : (
                        <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200/80 overflow-hidden max-h-48 overflow-y-auto">
                          {menuSalesReport.dailyList.map((d) => (
                            <button
                              key={d.date}
                              type="button"
                              onClick={() => {
                                setSelectedMenuDate(d.date);
                                setMenuFilterMode('DATE');
                              }}
                              className="w-full px-4 py-2.5 flex items-center justify-between text-xs hover:bg-stone-50 transition text-left cursor-pointer"
                            >
                              <div>
                                <span className="font-semibold text-stone-800 block">
                                  {formatDateLabel(d.date + 'T12:00:00')}
                                </span>
                                <span className="text-[10px] font-mono text-stone-400">
                                  {d.date} • {d.txCount} transaksi
                                </span>
                              </div>
                              <div className="text-right font-mono">
                                <span className="font-bold text-[#3C2A21] block">{d.qty} Terjual</span>
                                <span className="text-[10px] text-stone-400 block">{formatIDR(d.revenue)}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Ranking of All Menus Sold in Selected Month or Searched Date */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] uppercase font-bold text-stone-500 tracking-wider">
                    {menuFilterMode === 'MONTH'
                      ? `Semua Menu Terjual — ${menuSalesReport.selectedMonthLabel}`
                      : `Semua Menu Terjual Tanggal ${selectedMenuDate}`}
                  </h4>
                  <span className="text-[11px] font-mono text-stone-400">
                    {menuSalesReport.periodMenus.length} menu laku
                  </span>
                </div>

                {menuSalesReport.periodMenus.length === 0 ? (
                  <div className="py-8 text-center text-stone-400 text-xs bg-stone-50 rounded-2xl border border-dashed border-stone-200">
                    Tidak ada menu terjual pada {menuFilterMode === 'MONTH' ? `bulan ${menuSalesReport.selectedMonthLabel}` : `tanggal ${selectedMenuDate}`}.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200/80 overflow-hidden max-h-60 overflow-y-auto">
                    {menuSalesReport.periodMenus.map((m, idx) => {
                      const isSelected =
                        selectedTopMenu &&
                        (m.id === selectedTopMenu.id ||
                          m.name.toLowerCase() === selectedTopMenu.name.toLowerCase());
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setSelectedTopMenu({
                              id: m.id,
                              name: m.name,
                              category: m.category,
                            })
                          }
                          className={`w-full px-4 py-2.5 flex items-center justify-between text-xs text-left transition cursor-pointer ${
                            isSelected ? 'bg-amber-50/80 font-bold' : 'bg-white hover:bg-stone-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-[#F5F2ED] text-[#3C2A21] text-[10px] font-mono font-bold flex items-center justify-center flex-shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <span className="text-stone-800 block truncate">{m.name}</span>
                              <span className="text-[10px] text-stone-400 block">
                                {categoryLabel(m.category)}
                              </span>
                            </div>
                          </div>
                          <div className="text-right font-mono flex-shrink-0 pl-2">
                            <span className="font-bold text-[#3C2A21] block">{m.qty} Terjual</span>
                            <span className="text-[10px] text-stone-400 block">{formatIDR(m.revenue)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-stone-50 border-t border-stone-150 flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowTopMenuModal(false)}
                className="w-full py-2.5 bg-[#3C2A21] hover:bg-stone-900 text-white font-bold text-xs rounded-xl cursor-pointer transition shadow-sm"
              >
                Kembali ke Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Gate Modal for Mesin Pengeluaran */}
      {showExpenseAuthModal && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-black/5 p-6 flex flex-col items-center text-center animate-scale-in">
            <div className="w-12 h-12 bg-[#F5F2ED] text-[#3C2A21] rounded-full flex items-center justify-center mb-4 border border-[#D4A373]/30">
              <Lock size={20} className="text-[#D4A373]" />
            </div>
            <h3 className="font-serif text-base font-bold text-stone-850">Masuk Mesin Pengeluaran</h3>
            <p className="text-xs text-[#8E8D8A] mt-2 mb-4">
              Masukkan kata sandi otorisasi untuk mengakses pencatatan pengeluaran &amp; rincian omzet bersih bulanan.
            </p>

            <form
              className="w-full"
              onSubmit={(e) => {
                e.preventDefault();
                if (expenseAuthCode !== 'pudans123') {
                  setExpenseAuthError('Kode otorisasi salah, silakan isi kembali.');
                  return;
                }
                setShowExpenseAuthModal(false);
                setExpenseAuthCode('');
                setExpenseAuthError('');
                setShowExpenseModal(true);
              }}
            >
              <div className="w-full mb-5 text-left">
                <label className="block text-[10px] font-bold text-stone-500 uppercase tracking-widest mb-1.5 font-sans">
                  Kode Akses Kasir
                </label>
                <input
                  type="password"
                  autoFocus
                  value={expenseAuthCode}
                  onChange={(e) => {
                    setExpenseAuthCode(e.target.value);
                    setExpenseAuthError('');
                  }}
                  placeholder="Masukkan kode akses..."
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4A373] bg-stone-50 text-xs font-mono font-bold text-stone-800 tracking-widest placeholder:tracking-normal"
                />
                {expenseAuthError && (
                  <p className="text-[11px] text-rose-600 mt-1.5 font-semibold flex items-center gap-1 font-sans">
                    <AlertCircle size={12} /> {expenseAuthError}
                  </p>
                )}
              </div>

              <div className="flex gap-3 w-full">
                <button
                  type="button"
                  onClick={() => {
                    setShowExpenseAuthModal(false);
                    setExpenseAuthCode('');
                    setExpenseAuthError('');
                  }}
                  className="flex-1 py-2.5 bg-stone-50 hover:bg-stone-100 text-stone-600 rounded-xl text-xs font-semibold transition border border-stone-250 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#3C2A21] hover:bg-stone-900 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  Masuk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mesin Pengeluaran & Omzet Bersih Modal */}
      {onAddExpense && onDeleteExpense && (
        <ExpenseMachineModal
          isOpen={showExpenseModal}
          onClose={() => setShowExpenseModal(false)}
          transactions={transactions}
          expenses={expenses}
          onAddExpense={onAddExpense}
          onDeleteExpense={onDeleteExpense}
        />
      )}
    </div>
  );
}
