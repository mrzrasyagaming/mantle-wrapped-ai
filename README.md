# MantleWrapped AI

**AI-Powered Wallet Analytics & Personality Report for Mantle Network**

Like Spotify Wrapped, but for your on-chain activity. Connect your wallet and let AI tell the story of your Mantle journey.

## Features

- **Wallet Personality** — AI assigns you a personality based on your on-chain behavior (DeFi Degen, Diamond Hands, Mantle OG, etc.)
- **On-Chain Analytics** — Total transactions, gas spent, unique contracts, token diversity, and more
- **AI Narrative** — A personalized, entertaining story about your wallet's journey on Mantle
- **Fun Facts** — AI-generated insights about your activity
- **Monthly Activity Chart** — Visual breakdown of your transaction history
- **Mantle Score** — A 0-100 score rating your Mantle engagement
- **Shareable Card** — Screenshot-friendly wrapped card to share on social media

## Tech Stack

- **Backend:** Node.js + Express
- **AI:** Groq API (LLaMA 3.3 70B)
- **On-Chain Data:** Mantle Explorer API (Etherscan-compatible)
- **Frontend:** Vanilla HTML/CSS/JS
- **Wallet:** MetaMask (Mantle Mainnet + Sepolia)

## Getting Started

### Prerequisites
- Node.js 18+
- Groq API key (free at [console.groq.com](https://console.groq.com))

### Installation

```bash
git clone https://github.com/username/mantle-wrapped-ai.git
cd mantle-wrapped-ai
npm install
```

### Configuration

```bash
cp .env.example .env
```

Edit `.env` and add your Groq API key:
```
GROQ_API_KEY=your_groq_api_key_here
PORT=3001
```

### Run

```bash
npm start
```

Open http://localhost:3001

## How It Works

1. User connects wallet or enters a Mantle wallet address
2. Backend fetches transaction history from Mantle Explorer API
3. Data is processed into meaningful statistics
4. AI (LLaMA 3.3 70B via Groq) analyzes the stats and generates:
   - Personality type and emoji
   - Entertaining narrative story
   - Fun facts and highlights
   - Mantle engagement score
5. Results are displayed in a beautiful, shareable wrapped card

## Screenshots

*(Coming soon)*

## License

MIT

## Built For

**When AI Meets Mantle** — Mantle Network Bounty
