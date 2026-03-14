// ===== STATE =====
let walletAddress = null;
let currentNetwork = 'mainnet';

// ===== NETWORK SELECT =====
document.getElementById('networkSelect').addEventListener('change', function () {
  currentNetwork = this.value;
  document.getElementById('footerNetwork').textContent =
    currentNetwork === 'mainnet' ? 'Mantle Mainnet' : 'Mantle Sepolia';
});

// ===== WALLET CONNECTION =====
const MANTLE_MAINNET = {
  chainId: '0x1388',
  chainName: 'Mantle',
  nativeCurrency: { name: 'MNT', symbol: 'MNT', decimals: 18 },
  rpcUrls: ['https://rpc.mantle.xyz'],
  blockExplorerUrls: ['https://mantlescan.xyz']
};

const MANTLE_TESTNET = {
  chainId: '0x138B',
  chainName: 'Mantle Sepolia Testnet',
  nativeCurrency: { name: 'MNT', symbol: 'MNT', decimals: 18 },
  rpcUrls: ['https://rpc.sepolia.mantle.xyz'],
  blockExplorerUrls: ['https://sepolia.mantlescan.xyz']
};

document.getElementById('connectWallet').addEventListener('click', async () => {
  if (!window.ethereum) {
    showToast('Please install MetaMask!');
    return;
  }

  try {
    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    walletAddress = accounts[0];

    const targetChain = currentNetwork === 'mainnet' ? MANTLE_MAINNET : MANTLE_TESTNET;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: targetChain.chainId }]
      });
    } catch (switchError) {
      if (switchError.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [targetChain]
        });
      }
    }

    const btn = document.getElementById('connectWallet');
    btn.classList.add('connected');
    btn.innerHTML = `<span class="wallet-dot"></span>${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;

    document.getElementById('addressInput').value = walletAddress;
    showToast('Wallet connected!');
  } catch (error) {
    showToast('Connection failed: ' + error.message);
  }
});

if (window.ethereum) {
  window.ethereum.on('accountsChanged', (accounts) => {
    if (accounts.length === 0) {
      walletAddress = null;
      const btn = document.getElementById('connectWallet');
      btn.classList.remove('connected');
      btn.innerHTML = '<span class="wallet-dot"></span>Connect Wallet';
      document.getElementById('addressInput').value = '';
    } else {
      walletAddress = accounts[0];
      const btn = document.getElementById('connectWallet');
      btn.innerHTML = `<span class="wallet-dot"></span>${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
      document.getElementById('addressInput').value = walletAddress;
    }
  });
}

// ===== PASTE ADDRESS =====
async function pasteAddress() {
  try {
    const text = await navigator.clipboard.readText();
    document.getElementById('addressInput').value = text.trim();
  } catch {
    showToast('Could not paste from clipboard');
  }
}

// ===== ANALYZE =====
async function handleAnalyze() {
  const address = document.getElementById('addressInput').value.trim() || walletAddress;

  if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
    showToast('Please enter a valid wallet address');
    return;
  }

  // Show loading
  document.getElementById('heroSection').classList.add('hidden');
  document.getElementById('resultsSection').classList.add('hidden');
  document.getElementById('loadingSection').classList.remove('hidden');

  const btn = document.getElementById('analyzeBtn');
  btn.disabled = true;

  try {
    // Animate loading steps
    updateStep(1, 'active');

    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, network: currentNetwork })
    });

    updateStep(1, 'done');
    updateStep(2, 'active');

    const data = await response.json();

    if (!data.success) throw new Error(data.error || 'Analysis failed');

    updateStep(2, 'done');
    updateStep(3, 'active');

    // Short delay for effect
    await new Promise(r => setTimeout(r, 500));
    updateStep(3, 'done');

    await new Promise(r => setTimeout(r, 300));

    // Render results
    renderResults(address, data.stats, data.wrapped);

    // Show results
    document.getElementById('loadingSection').classList.add('hidden');
    document.getElementById('resultsSection').classList.remove('hidden');

  } catch (error) {
    showToast('Error: ' + error.message);
    document.getElementById('loadingSection').classList.add('hidden');
    document.getElementById('heroSection').classList.remove('hidden');
  } finally {
    btn.disabled = false;
  }
}

function updateStep(stepNum, state) {
  const step = document.getElementById(`step${stepNum}`);
  const dot = step.querySelector('.step-dot');

  step.classList.remove('active', 'done');
  dot.classList.remove('active', 'done');

  if (state === 'active') {
    step.classList.add('active');
    dot.classList.add('active');
  } else if (state === 'done') {
    step.classList.add('done');
    dot.classList.add('done');
  }
}

// ===== RENDER RESULTS =====
function renderResults(address, stats, wrapped) {
  // Address
  document.getElementById('cardAddress').textContent =
    `${address.slice(0, 6)}...${address.slice(-4)}`;

  // Personality
  document.getElementById('personalityEmoji').textContent = wrapped.personality.emoji;
  document.getElementById('personalityTitle').textContent = wrapped.personality.title;
  document.getElementById('personalityDesc').textContent = wrapped.personality.description;

  // Score
  animateScore(wrapped.mantleScore || 50);
  document.getElementById('scoreLabel').textContent = wrapped.scoreLabel || 'Mantle User';

  // Stats grid
  renderStatsGrid(stats);

  // Narrative
  document.getElementById('narrativeText').textContent = wrapped.narrative;

  // Fun facts
  renderFunFacts(wrapped.funFacts || []);

  // Highlights
  renderHighlights(wrapped.highlights || []);

  // Chart
  renderChart(stats.monthlyActivity || {});
}

function animateScore(target) {
  const circle = document.getElementById('scoreCircle');
  const valueEl = document.getElementById('scoreValue');
  const circumference = 327; // 2 * PI * 52
  const offset = circumference - (target / 100) * circumference;

  circle.style.transition = 'stroke-dashoffset 1.5s ease';
  circle.style.strokeDashoffset = offset;

  // Animate number
  let current = 0;
  const duration = 1500;
  const start = performance.now();

  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    current = Math.round(progress * target);
    valueEl.textContent = current;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function renderStatsGrid(stats) {
  const grid = document.getElementById('statsGrid');
  const items = [
    { value: stats.totalTransactions.toLocaleString(), label: 'Transactions' },
    { value: `${stats.totalGasSpent} MNT`, label: 'Gas Spent' },
    { value: stats.uniqueContracts.toLocaleString(), label: 'Contracts' },
    { value: stats.firstTransactionDate || 'N/A', label: 'First TX' },
    { value: stats.uniqueTokens.length.toString(), label: 'Tokens' },
    { value: `${stats.currentBalance} MNT`, label: 'Balance' }
  ];

  grid.innerHTML = items.map(item => `
    <div class="stat-item">
      <div class="stat-value">${item.value}</div>
      <div class="stat-label">${item.label}</div>
    </div>
  `).join('');
}

function renderFunFacts(facts) {
  const list = document.getElementById('factsList');
  const icons = ['&#127775;', '&#128640;', '&#9889;', '&#127942;', '&#128161;'];

  list.innerHTML = facts.map((fact, i) => `
    <div class="fact-item">
      <span class="fact-icon">${icons[i % icons.length]}</span>
      <span>${escapeHtml(fact)}</span>
    </div>
  `).join('');
}

function renderHighlights(highlights) {
  const list = document.getElementById('highlightsList');
  list.innerHTML = highlights.map(h => `
    <div class="highlight-item">
      <span class="highlight-dot"></span>
      <span>${escapeHtml(h)}</span>
    </div>
  `).join('');
}

function renderChart(monthlyActivity) {
  const container = document.getElementById('chartContainer');
  const entries = Object.entries(monthlyActivity).sort((a, b) => a[0].localeCompare(b[0]));

  if (entries.length === 0) {
    container.innerHTML = '<p style="color: var(--text-muted); text-align: center; width: 100%;">No monthly data available</p>';
    return;
  }

  const maxCount = Math.max(...entries.map(e => e[1]));

  // Show last 12 months max
  const recent = entries.slice(-12);

  container.innerHTML = recent.map(([month, count]) => {
    const height = Math.max((count / maxCount) * 100, 4);
    const shortMonth = month.slice(2); // "2024-03" → "24-03"
    return `
      <div class="chart-bar-wrapper">
        <span class="chart-count">${count}</span>
        <div class="chart-bar" style="height: ${height}%"></div>
        <span class="chart-label">${shortMonth}</span>
      </div>
    `;
  }).join('');
}

// ===== CAPTURE & SHARE =====
async function captureCard() {
  const card = document.getElementById('wrappedCard');
  const canvas = await html2canvas(card, {
    backgroundColor: '#120820',
    scale: 2,
    useCORS: true,
    logging: false
  });
  return canvas;
}

async function downloadCard() {
  try {
    showToast('Generating image...');
    const canvas = await captureCard();
    const link = document.createElement('a');
    link.download = 'mantle-wrapped.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('Image saved!');
  } catch (err) {
    showToast('Failed to capture: ' + err.message);
  }
}

async function shareToX() {
  const address = document.getElementById('addressInput').value.trim() || walletAddress || '';
  const personality = document.getElementById('personalityTitle').textContent || '';
  const score = document.getElementById('scoreValue').textContent || '0';

  const text = `My MantleWrapped AI report is in! 🎉

${personality} with a Mantle Score of ${score}/100

Unwrap YOUR Mantle journey → mantlewrapped.ai

#WhenAIMeetsMantle #MantleNetwork #AI`;

  // Try native share (mobile — can include image)
  if (navigator.share && navigator.canShare) {
    try {
      showToast('Preparing share...');
      const canvas = await captureCard();
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      const file = new File([blob], 'mantle-wrapped.png', { type: 'image/png' });

      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          text: text,
          files: [file]
        });
        return;
      }
    } catch (err) {
      if (err.name === 'AbortError') return; // user cancelled
    }
  }

  // Fallback: download image + open X intent
  try {
    showToast('Downloading image + opening X...');
    const canvas = await captureCard();
    const link = document.createElement('a');
    link.download = 'mantle-wrapped.png';
    link.href = canvas.toDataURL('image/png');
    link.click();

    // Open X compose with pre-filled text
    const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    setTimeout(() => window.open(xUrl, '_blank'), 500);
  } catch (err) {
    // Last fallback: just open X
    const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(xUrl, '_blank');
  }
}

// ===== UTILITIES =====
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showToast(message) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}
