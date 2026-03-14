const express = require('express');
const router = express.Router();
const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Routescan API (Etherscan-compatible, works for Mantle)
const EXPLORER_API = 'https://api.routescan.io/v2/network/mainnet/evm/5000/etherscan/api';
const EXPLORER_API_SEPOLIA = 'https://api.routescan.io/v2/network/testnet/evm/5003/etherscan/api';

// Fetch data from Mantle Explorer API (paginated to get more results)
async function fetchExplorerData(address, network) {
  const baseUrl = network === 'mainnet' ? EXPLORER_API : EXPLORER_API_SEPOLIA;

  // Fetch multiple pages of transactions (up to 500)
  async function fetchAllTx(action, maxPages = 5) {
    let allResults = [];
    for (let page = 1; page <= maxPages; page++) {
      const res = await fetch(`${baseUrl}?module=account&action=${action}&address=${address}&startblock=0&endblock=99999999&sort=asc&page=${page}&offset=100`);
      const data = await res.json();
      if (data.status === '1' && Array.isArray(data.result) && data.result.length > 0) {
        allResults = allResults.concat(data.result);
        if (data.result.length < 100) break; // last page
      } else {
        break;
      }
    }
    return allResults;
  }

  const [transactions, tokenTransfers, balRes] = await Promise.all([
    fetchAllTx('txlist'),
    fetchAllTx('tokentx'),
    fetch(`${baseUrl}?module=account&action=balance&address=${address}`).then(r => r.json())
  ]);

  return {
    transactions,
    tokenTransfers,
    balance: balRes.status === '1' ? balRes.result : '0'
  };
}

// Process raw data into stats
function processStats(address, data) {
  const { transactions, tokenTransfers, balance } = data;
  const addr = address.toLowerCase();

  // Basic counts
  const totalTx = transactions.length;
  const totalTokenTx = tokenTransfers.length;

  // Gas spent
  let totalGasWei = BigInt(0);
  transactions.forEach(tx => {
    if (tx.from.toLowerCase() === addr) {
      totalGasWei += BigInt(tx.gasUsed) * BigInt(tx.gasPrice);
    }
  });
  const totalGasMNT = Number(totalGasWei) / 1e18;

  // Balance
  const balanceMNT = Number(BigInt(balance)) / 1e18;

  // First & last tx
  const firstTx = transactions[0];
  const lastTx = transactions[transactions.length - 1];
  const firstDate = firstTx ? new Date(Number(firstTx.timeStamp) * 1000).toISOString().split('T')[0] : null;
  const lastDate = lastTx ? new Date(Number(lastTx.timeStamp) * 1000).toISOString().split('T')[0] : null;

  // Outgoing vs incoming
  let outgoing = 0, incoming = 0;
  transactions.forEach(tx => {
    if (tx.from.toLowerCase() === addr) outgoing++;
    if (tx.to && tx.to.toLowerCase() === addr) incoming++;
  });

  // Unique contracts interacted
  const contractsSet = new Set();
  transactions.forEach(tx => {
    if (tx.to && tx.to.toLowerCase() !== addr) {
      contractsSet.add(tx.to.toLowerCase());
    }
  });

  // Top interacted addresses
  const addressCounts = {};
  transactions.forEach(tx => {
    const target = tx.from.toLowerCase() === addr
      ? (tx.to || '').toLowerCase()
      : tx.from.toLowerCase();
    if (target && target !== addr) {
      addressCounts[target] = (addressCounts[target] || 0) + 1;
    }
  });
  const topAddresses = Object.entries(addressCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([addr, count]) => ({ address: addr, count }));

  // Monthly activity
  const monthlyActivity = {};
  transactions.forEach(tx => {
    const date = new Date(Number(tx.timeStamp) * 1000);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    monthlyActivity[key] = (monthlyActivity[key] || 0) + 1;
  });
  const mostActiveMonth = Object.entries(monthlyActivity)
    .sort((a, b) => b[1] - a[1])[0];

  // Token diversity
  const uniqueTokens = new Set();
  tokenTransfers.forEach(tx => {
    uniqueTokens.add(tx.tokenSymbol || tx.tokenName);
  });

  // Value transferred (MNT)
  let totalValueSent = BigInt(0);
  let totalValueReceived = BigInt(0);
  transactions.forEach(tx => {
    if (tx.from.toLowerCase() === addr && tx.value !== '0') {
      totalValueSent += BigInt(tx.value);
    }
    if (tx.to && tx.to.toLowerCase() === addr && tx.value !== '0') {
      totalValueReceived += BigInt(tx.value);
    }
  });

  return {
    totalTransactions: totalTx,
    totalTokenTransfers: totalTokenTx,
    outgoingTx: outgoing,
    incomingTx: incoming,
    totalGasSpent: totalGasMNT.toFixed(6),
    currentBalance: balanceMNT.toFixed(4),
    firstTransactionDate: firstDate,
    lastTransactionDate: lastDate,
    uniqueContracts: contractsSet.size,
    topInteracted: topAddresses,
    mostActiveMonth: mostActiveMonth ? { month: mostActiveMonth[0], count: mostActiveMonth[1] } : null,
    uniqueTokens: [...uniqueTokens],
    totalValueSent: (Number(totalValueSent) / 1e18).toFixed(4),
    totalValueReceived: (Number(totalValueReceived) / 1e18).toFixed(4),
    monthlyActivity
  };
}

// Generate AI wrapped narrative
async function generateWrapped(address, stats) {
  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      {
        role: 'system',
        content: `You are MantleWrapped AI, a fun and insightful AI that creates "Spotify Wrapped"-style reports for Mantle Network wallets.

Given wallet statistics, generate an entertaining and personalized report.

You MUST respond in this EXACT JSON format (no markdown, no code blocks, just raw JSON):
{
  "personality": {
    "title": "A fun personality title like: DeFi Degen, Diamond Hands, Mantle OG, Gas Optimizer, Token Explorer, Quiet Observer, Power Trader, Smart Saver, etc.",
    "emoji": "One emoji that represents the personality",
    "description": "One sentence describing this personality type"
  },
  "narrative": "A 3-4 paragraph fun narrative story about this wallet's journey on Mantle. Be creative, witty, and reference actual stats. Use second person (you). Make it feel personal and entertaining like Spotify Wrapped.",
  "funFacts": [
    "Fun fact 1 based on the data",
    "Fun fact 2 based on the data",
    "Fun fact 3 based on the data"
  ],
  "highlights": [
    "Key highlight 1",
    "Key highlight 2",
    "Key highlight 3"
  ],
  "mantleScore": 75,
  "scoreLabel": "A label for the score like: Mantle Enthusiast, Mantle Pioneer, etc."
}

Rules:
- mantleScore should be 1-100 based on activity level
- Be fun, witty, and entertaining
- Reference actual numbers from the stats
- If wallet has very few transactions, still be encouraging
- ONLY output valid JSON, nothing else`
      },
      {
        role: 'user',
        content: `Generate a Mantle Wrapped report for wallet ${address.slice(0, 6)}...${address.slice(-4)}:

${JSON.stringify(stats, null, 2)}`
      }
    ],
    temperature: 0.7,
    max_tokens: 2000,
  });

  const raw = completion.choices[0].message.content;

  // Try to parse JSON from the response
  try {
    // Remove potential markdown code blocks
    const cleaned = raw.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
  } catch {
    return {
      personality: { title: 'Mantle Explorer', emoji: '🔍', description: 'A curious soul exploring the Mantle ecosystem' },
      narrative: raw,
      funFacts: ['You are part of the Mantle community!'],
      highlights: ['Active on Mantle Network'],
      mantleScore: 50,
      scoreLabel: 'Mantle Explorer'
    };
  }
}

// Main analyze endpoint
router.post('/analyze', async (req, res) => {
  try {
    const { address, network = 'mainnet' } = req.body;

    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({ success: false, error: 'Invalid wallet address' });
    }

    // Fetch on-chain data
    const chainData = await fetchExplorerData(address, network);

    // Process into stats
    const stats = processStats(address, chainData);

    // Generate AI wrapped
    const wrapped = await generateWrapped(address, stats);

    res.json({
      success: true,
      address,
      stats,
      wrapped
    });
  } catch (error) {
    console.error('Analyze error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Quick stats endpoint (no AI, just chain data)
router.post('/stats', async (req, res) => {
  try {
    const { address, network = 'mainnet' } = req.body;

    if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
      return res.status(400).json({ success: false, error: 'Invalid wallet address' });
    }

    const chainData = await fetchExplorerData(address, network);
    const stats = processStats(address, chainData);

    res.json({ success: true, address, stats });
  } catch (error) {
    console.error('Stats error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
