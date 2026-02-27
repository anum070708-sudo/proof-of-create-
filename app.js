/**
 * ProofOfCreate - Core Application Logic
 * Hackathon Demo Version (Web3 Ethereum Backend)
 */

// Supabase Init
const supabaseUrl = 'https://kawcrmsknuokcpatolds.supabase.co';
const supabaseKey = 'sb_publishable_RKBp89g2qq1mDqSW2pIDeg_GuV0RTJ4';
const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

// IPFS Pinata Authentication
const PINATA_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySW5mb3JtYXRpb24iOnsiaWQiOiJmYmEwYTRkNy03YzRmLTRmZTAtOTM0Yy0yMDllMmMzMWM5MjkiLCJlbWFpbCI6ImFydW5hYmlzaGVrMjAwN0BnbWFpbC5jb20iLCJlbWFpbF92ZXJpZmllZCI6dHJ1ZSwicGluX3BvbGljeSI6eyJyZWdpb25zIjpbeyJkZXNpcmVkUmVwbGljYXRpb25Db3VudCI6MSwiaWQiOiJGUkExIn0seyJkZXNpcmVkUmVwbGljYXRpb25Db3VudCI6MSwiaWQiOiJOWUMxIn1dLCJ2ZXJzaW9uIjoxfSwibWZhX2VuYWJsZWQiOmZhbHNlLCJzdGF0dXMiOiJBQ1RJVkUifSwiYXV0aGVudGljYXRpb25UeXBlIjoic2NvcGVkS2V5Iiwic2NvcGVkS2V5S2V5IjoiYTY3MzA0MzczNWMzZjg2N2I4Y2UiLCJzY29wZWRLZXlTZWNyZXQiOiJmMjliMmM5MzM5YTE1NDM0ZWZmOTYzOGRlYzg5OWI5MWVmZWE3NmU3ZmM3NGRlNGM2YjZhZTQzZTQ1M2Y5MDVmIiwiZXhwIjoxODAzNjkxMjYyfQ.D-qM2Dw2BJFo3VgTcT1ROwMRqllD1eA3cigwAHclMWQ';

// Your custom Deployed Contract Address from Remix
const CONTRACT_ADDRESS = '0x5D1a00Ca453916ffC6ab13f5284c16D09eF2ce99';

// The ABI you copied from Remix Compiler 
const CONTRACT_ABI = [
    {
        "anonymous": false,
        "inputs": [
            {
                "indexed": true,
                "internalType": "bytes32",
                "name": "contentHash",
                "type": "bytes32"
            },
            {
                "indexed": true,
                "internalType": "address",
                "name": "owner",
                "type": "address"
            },
            {
                "indexed": false,
                "internalType": "uint256",
                "name": "timestamp",
                "type": "uint256"
            }
        ],
        "name": "ContentRegistered",
        "type": "event"
    },
    {
        "inputs": [
            {
                "internalType": "bytes32",
                "name": "contentHash",
                "type": "bytes32"
            }
        ],
        "name": "getContent",
        "outputs": [
            {
                "internalType": "address",
                "name": "owner",
                "type": "address"
            },
            {
                "internalType": "uint256",
                "name": "timestamp",
                "type": "uint256"
            },
            {
                "internalType": "bool",
                "name": "exists",
                "type": "bool"
            }
        ],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [
            {
                "internalType": "bytes32",
                "name": "contentHash",
                "type": "bytes32"
            }
        ],
        "name": "registerContent",
        "outputs": [],
        "stateMutability": "nonpayable",
        "type": "function"
    },
    {
        "inputs": [],
        "name": "totalRegistrations",
        "outputs": [
            {
                "internalType": "uint256",
                "name": "",
                "type": "uint256"
            }
        ],
        "stateMutability": "view",
        "type": "function"
    }
];

const app = {
    // --- STATE ---
    currentAccount: null,
    currentAccountName: null,
    currentHash: null,
    provider: null,
    signer: null,
    contract: null,

    // --- INITIALIZATION ---
    init() {
        this.navigate('home');
        this.checkIfWalletIsConnected();

        // Setup Web3 Listeners
        if (window.ethereum) {
            window.ethereum.on('accountsChanged', (accounts) => {
                if (accounts.length > 0) {
                    this.connectWallet(); // Reconnect implicitly
                } else {
                    this.currentAccount = null;
                    this.updateAuthUI();
                    this.navigate('home');
                }
            });
        }
    },

    // --- ROUTING ---
    navigate(viewId) {
        // Hide all views
        document.querySelectorAll('.view').forEach(v => {
            v.classList.add('hidden');
        });

        // Reset Dropzones & Preview states
        if (viewId === 'register' || viewId === 'verify') {
            const p = document.getElementById(`${viewId}-preview`);
            if (p) p.classList.add('hidden');
            const s = document.getElementById(`${viewId}-status`);
            if (s) s.classList.add('hidden');
            const r = document.getElementById(`${viewId}-result`);
            if (r) r.classList.add('hidden');
            const f = document.getElementById(`${viewId}-upload`);
            if (f) f.value = ""; // clear file input
        }

        // Show target view
        const target = document.getElementById(`view-${viewId}`);
        if (target) {
            target.classList.remove('hidden');
        }

        // Update Nav links
        document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
        const activeLink = document.getElementById(`nav-${viewId}`);
        if (activeLink) activeLink.classList.add('active');

        // View specific logic
        if (viewId === 'dashboard') {
            this.renderDashboard();
        }
    },

    // --- WEB3 AUTHENTICATION (METAMASK) ---
    async checkIfWalletIsConnected() {
        try {
            if (!window.ethereum) return;

            // Ethers v6 Setup
            this.provider = new ethers.BrowserProvider(window.ethereum);
            const accounts = await this.provider.send("eth_accounts", []);

            if (accounts.length > 0) {
                this.currentAccount = accounts[0];
                this.signer = await this.provider.getSigner();
                this.contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, this.signer);
                await this.checkSupabaseUser();
            }
        } catch (error) {
            console.error("Wallet hook error:", error);
        }
    },

    async connectWallet() {
        try {
            if (!window.ethereum) {
                alert("Please install MetaMask to use this application.");
                return;
            }

            // Request account access
            this.provider = new ethers.BrowserProvider(window.ethereum);
            await this.provider.send("eth_requestAccounts", []);

            this.signer = await this.provider.getSigner();
            this.currentAccount = await this.signer.getAddress();

            // Initialize Contract
            this.contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, this.signer);

            await this.checkSupabaseUser();
        } catch (error) {
            console.error("Connection failed", error);
        }
    },

    async checkSupabaseUser() {
        if (!this.currentAccount) return;

        try {
            const { data, error } = await supabaseClient
                .from('users')
                .select('owner_name')
                .eq('wallet_address', this.currentAccount.toLowerCase())
                .single();

            if (data && data.owner_name) {
                this.currentAccountName = data.owner_name;
                this.updateAuthUI();
                this.navigate('dashboard');
            } else {
                // Show modal to set name
                const modal = document.getElementById('auth-modal');
                if (modal) {
                    modal.classList.remove('hidden');
                    modal.style.display = 'flex';
                } else {
                    this.updateAuthUI();
                    this.navigate('dashboard');
                }
            }
        } catch (err) {
            console.error(err);
            // Default to navigation if query fails (e.g. no internet, or table not setup)
            this.updateAuthUI();
            this.navigate('dashboard');
        }
    },

    async saveCreatorName() {
        const nameInput = document.getElementById('creator-name-input').value;
        if (!nameInput.trim()) return;

        try {
            const { error } = await supabaseClient
                .from('users')
                .upsert({
                    wallet_address: this.currentAccount.toLowerCase(),
                    owner_name: nameInput.trim()
                });

            if (error) throw error;

            this.currentAccountName = nameInput.trim();
            const modal = document.getElementById('auth-modal');
            if (modal) {
                modal.classList.add('hidden');
                modal.style.display = 'none';
            }
            this.updateAuthUI();
            this.navigate('dashboard');
        } catch (err) {
            console.error(err);
            alert("Error saving name to Supabase.");
        }
    },

    disconnectWallet() {
        this.currentAccount = null;
        this.currentAccountName = null;
        this.provider = null;
        this.signer = null;
        this.contract = null;
        this.updateAuthUI();
        this.navigate('home');
    },

    updateAuthUI() {
        const btn = document.getElementById('auth-btn');
        const heroBtn = document.getElementById('hero-auth-btn');
        const navDash = document.getElementById('nav-dashboard');
        const navReg = document.getElementById('nav-register');
        const navLogout = document.getElementById('nav-logout');
        const dispName = document.getElementById('user-display-name');

        if (this.currentAccount) {
            const shortAddr = `${this.currentAccount.substring(0, 6)}...${this.currentAccount.substring(38)}`;
            btn.innerText = shortAddr;
            if (heroBtn) heroBtn.innerText = "Go to Dashboard";
            if (heroBtn) heroBtn.onclick = () => this.navigate('dashboard');
            navDash.classList.remove('hidden');
            navReg.classList.remove('hidden');
            if (navLogout) navLogout.classList.remove('hidden');
            if (dispName) dispName.innerText = this.currentAccountName || shortAddr;
        } else {
            btn.innerText = "Connect Wallet";
            if (heroBtn) heroBtn.innerText = "Connect Web3 Wallet";
            if (heroBtn) heroBtn.onclick = () => this.connectWallet();
            navDash.classList.add('hidden');
            navReg.classList.add('hidden');
            if (navLogout) navLogout.classList.add('hidden');
        }
    },

    // --- HASHING UTILITY ---
    async handleFileSelect(event, context) {
        const file = event.target.files[0];
        if (!file) return;

        // Read file via ArrayBuffer and hash using Crypto API
        const reader = new FileReader();
        reader.onload = async (e) => {
            const arrayBuffer = e.target.result;
            const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
            const finalHash = '0x' + hashHex;

            if (context === 'register') {
                this.currentHash = finalHash;
                document.getElementById('register-hash-display').innerText = finalHash;
                document.getElementById('register-preview').classList.remove('hidden');
                document.getElementById('register-status').classList.add('hidden');
            } else if (context === 'verify') {
                this.verifyOnBlockchain(finalHash);
            }
        };
        reader.readAsArrayBuffer(file);
    },

    // --- SMART CONTRACT INTERACTION (WEB3) ---

    // Registering logic
    async registerOnBlockchain() {
        if (!this.currentHash || !this.contract) return;

        const statusEl = document.getElementById('register-status');
        statusEl.classList.remove('hidden', 'badge-success', 'badge-error');

        // Simulate Blockchain / Supabase call state
        statusEl.innerHTML = "Opening MetaMask... please sign the transaction.";
        statusEl.style.backgroundColor = 'rgba(255,255,255,0.1)';
        statusEl.style.color = 'white';

        try {
            // 1. First, CHECK if it's already registered via the read function to save gas
            const [owner, timestamp, exists] = await this.contract.getContent(this.currentHash);

            if (exists) {
                // Query who actually owns the duplicate hash
                let dupOwnerName = owner;
                try {
                    const { data } = await supabaseClient
                        .from('users')
                        .select('owner_name')
                        .eq('wallet_address', owner.toLowerCase())
                        .single();
                    if (data && data.owner_name) {
                        dupOwnerName = data.owner_name;
                    }
                } catch (e) { console.error("Duplicate owner fetch failed", e); }

                statusEl.className = 'mt-4 p-3 rounded badge-error';
                statusEl.innerHTML = `<strong>Registration Failed: Duplicate</strong><br>This content is already copyrighted by <strong>${dupOwnerName}</strong> (${owner.substring(0, 8)}...) on ${new Date(Number(timestamp) * 1000).toLocaleString()}.<br><span style="font-size:0.8rem; margin-top:8px; display:block;">Tamper-proof record verified on-chain.</span>`;
                return;
            }

            // 2. If it does not exist, send the Write Transaction
            statusEl.innerText = "Transaction Sent! Waiting for block confirmation...";

            const tx = await this.contract.registerContent(this.currentHash);
            await tx.wait(); // Wait for it to be mined

            // Upload Metadata directly to IPFS
            statusEl.innerText = "Block confirmed! Uploading Metadata to IPFS...";
            let ipfsUrl = "#";
            try {
                const metadata = {
                    name: "ProofOfCreate Certificate",
                    description: `Immutable copyright registration for hash ${this.currentHash}`,
                    attributes: [
                        { trait_type: "Creator", value: this.currentAccountName || "DeFi Creator" },
                        { trait_type: "Timestamp", value: new Date().toISOString() }
                    ]
                };

                const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${PINATA_JWT}`
                    },
                    body: JSON.stringify({
                        pinataContent: metadata,
                        pinataMetadata: { name: `ProofOfCreate_${this.currentHash.substring(0, 10)}.json` }
                    })
                });

                if (res.ok) {
                    const ipfsData = await res.json();
                    ipfsUrl = `https://gateway.pinata.cloud/ipfs/${ipfsData.IpfsHash}`;
                }
            } catch (e) { console.error("IPFS Upload Failed", e); }

            statusEl.className = 'mt-4 p-3 rounded badge-success';
            statusEl.innerHTML = `<strong>Successfully Minted!</strong><br>Hash confirmed in block.<br><a href="${ipfsUrl}" target="_blank" style="color:#4ade80; text-decoration: underline;">View IPFS Metadata</a>`;

            // Save the certificate data to Supabase
            try {
                const { error: certError } = await supabaseClient
                    .from('certificates')
                    .insert({
                        hash: this.currentHash,
                        wallet_address: this.currentAccount.toLowerCase()
                    });
                if (certError) console.error("Supabase Certificate Save Error", certError);
            } catch (e) {
                console.error("Failed to push cert mapping", e);
            }

            setTimeout(() => {
                this.viewCertificate(this.currentHash);
            }, 3000);

        } catch (err) {
            console.error(err);

            let errMsg = "Blockchain error. Did you reject the transaction?";
            if (err.reason && err.reason.includes("already registered")) {
                errMsg = "Execution Reverted: This hash is already minted!";
            }

            statusEl.className = 'mt-4 p-3 rounded badge-error';
            statusEl.innerText = errMsg;
        }
    },

    // Verification Logic
    async verifyOnBlockchain(hashHex) {
        const resEl = document.getElementById('verify-result');
        resEl.classList.remove('hidden', 'badge-success', 'badge-error');

        resEl.innerText = `Querying Blockchain State for hash: ${hashHex.substring(0, 10)}...`;
        resEl.style.backgroundColor = 'rgba(255,255,255,0.1)';
        resEl.style.color = 'white';

        try {
            // Connect a read-only provider if wallet not connected, otherwise use contract.
            let readContract = this.contract;
            if (!readContract) {
                const readProvider = new ethers.BrowserProvider(window.ethereum);
                readContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, readProvider);
            }

            const [owner, timestamp, exists] = await readContract.getContent(hashHex);

            if (exists) {
                resEl.className = 'mt-4 p-3 rounded badge-success';
                resEl.innerHTML = `<h3 style="margin-bottom:0.5rem; color: var(--success);">This content is copyrighted.</h3>
          <p style="margin-bottom: 0;">Original Owner Wallet: <strong>${owner.substring(0, 6)}...${owner.substring(38)}</strong></p>
          <p style="margin-bottom: 0; font-size: 0.9rem;">Registered on block at: ${new Date(Number(timestamp) * 1000).toLocaleString()}</p>`;
            } else {
                resEl.className = 'mt-4 p-3 rounded badge-error';
                resEl.innerHTML = `<h3 style="margin-bottom:0.5rem; color: var(--warning);">This content is not copyrighted.</h3>
          <p style="margin-bottom: 0; font-size: 0.9rem;">No record found on the ProofOfCreate Smart Contract for this hash.</p>`;
            }
        } catch (err) {
            console.error(err);
            resEl.className = 'mt-4 p-3 rounded badge-error';
            resEl.innerText = "RPC Error: Ensure you are connected to the correct network where the contract is deployed.";
        }
    },

    // --- DASHBOARD AND CERTIFICATE VIEWS ---
    async renderDashboard() {
        const grid = document.getElementById('dashboard-grid');
        const empty = document.getElementById('dashboard-empty');
        if (!this.currentAccount || !this.contract) return;

        // A real dApp would typically rely on an indexer (like The Graph) or event querying here.
        // Since we just have a basic contract, we will query the past ContentRegistered events to find the user's items.
        grid.innerHTML = '<p>Querying Ethereum logs for your certificates...</p>';
        empty.classList.add('hidden');
        grid.classList.remove('hidden');

        try {
            const filter = this.contract.filters.ContentRegistered(null, this.currentAccount);
            const events = await this.contract.queryFilter(filter, 0, "latest"); // Fetch all from block 0

            if (!events || events.length === 0) {
                grid.classList.add('hidden');
                empty.classList.remove('hidden');
            } else {
                empty.classList.add('hidden');
                grid.classList.remove('hidden');

                grid.innerHTML = events.map(event => {
                    const evHash = event.args.contentHash;
                    const evTime = Number(event.args.timestamp) * 1000;

                    return `
          <div class="glass-card cert-card" onclick="app.viewCertificate('${evHash}')">
            <div class="badge badge-success mb-2" style="font-size: 0.7rem;">Verified on Chain</div>
            <h4 style="margin-bottom: 0.5rem;">Digital Asset</h4>
            <p style="font-family: monospace; font-size: 0.8rem; margin-bottom: 1rem; color: var(--text-tertiary); word-break: break-all;">
              ${evHash.substring(0, 20)}...
            </p>
            <p style="font-size: 0.85rem; margin-bottom: 0; color: var(--text-secondary);">
              ${new Date(evTime).toLocaleDateString()}
            </p>
          </div>
        `}).join('');
            }
        } catch (err) {
            console.error(err);
            grid.innerHTML = '<p style="color:red;">Failed to query blockchain events. Ensure network connection.</p>';
        }
    },

    async viewCertificate(hashHex) {
        try {
            let readContract = this.contract;
            if (!readContract && window.ethereum) {
                const readProvider = new ethers.BrowserProvider(window.ethereum);
                readContract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, readProvider);
            }

            const [owner, timestamp, exists] = await readContract.getContent(hashHex);

            if (!exists) throw new Error("Cert not found on chain");

            // Query Supabase for Owner Name
            let ownerName = "Unknown Creator";
            try {
                const { data } = await supabaseClient
                    .from('users')
                    .select('owner_name')
                    .eq('wallet_address', owner.toLowerCase())
                    .single();
                if (data && data.owner_name) {
                    ownerName = data.owner_name;
                }
            } catch (e) { console.error(e); }

            document.getElementById('cert-owner').innerText = ownerName;
            document.getElementById('cert-owner-id').innerText = `${owner.substring(0, 6)}...${owner.substring(38)}`;
            document.getElementById('cert-hash').innerText = hashHex;
            document.getElementById('cert-timestamp').innerText = new Date(Number(timestamp) * 1000).toLocaleString();

            this.navigate('certificate');
        } catch (err) {
            console.error(err);
            alert("Could not load certificate from the blockchain.");
        }
    }
};

// Start App
window.onload = () => app.init();
