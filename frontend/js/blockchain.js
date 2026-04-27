/**
 * FNV-1a Hash + Voting blockchain implementation
 */

window.Blockchain = {
    // FNV-1a hash algorithm matching backend
    simHash: function(str) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(16).padStart(8, '0') + 
               Date.now().toString(16).padStart(12, '0') + 
               Math.random().toString(16).substring(2, 10);
    },

    getLastBlock: function() {
        const chain = DB.get('blockchain', []);
        if (chain.length === 0) return null;
        return chain[chain.length - 1];
    },

    addBlock: function(data, voterVid) {
        const chain = DB.get('blockchain', []);
        const prevBlock = this.getLastBlock();
        const prevHash = prevBlock ? prevBlock.hash : "00000000000000000000000000000000";
        
        const timestamp = new Date().toISOString();
        const blockString = `${timestamp}|${data}|${voterVid}|${prevHash}`;
        
        // Simulating SHA-256 with an FNV-1a structure for frontend preview
        const hash = this.simHash(blockString);
        
        const newBlock = {
            id: chain.length + 1,
            timestamp,
            data,
            voter: voterVid,
            prevHash,
            hash
        };
        
        chain.push(newBlock);
        DB.set('blockchain', chain);
        return newBlock;
    },

    verifyChain: function() {
        const chain = DB.get('blockchain', []);
        for (let i = 1; i < chain.length; i++) {
            const currentBlock = chain[i];
            const previousBlock = chain[i - 1];

            if (currentBlock.prevHash !== previousBlock.hash) {
                return { valid: false, brokenIndex: i };
            }
        }
        return { valid: true };
    }
};
