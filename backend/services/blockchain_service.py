import hashlib
from backend.database.models import Blockchain, db

def sha256(data):
    """Return SHA-256 hash of a string."""
    return hashlib.sha256(data.encode('utf-8')).hexdigest()

def get_last_block():
    """Query blockchain for the most recent block."""
    return Blockchain.query.order_by(Blockchain.id.desc()).first()

def add_vote_block(voter_vid, candidate_id):
    """Chain new block with SHA-256 hash."""
    prev_block = get_last_block()
    prev_hash = prev_block.hash if prev_block else "0000000000000000000000000000000000000000000000000000000000000000"
    
    data = f"VOTE|CANDIDATE:{candidate_id}"
    import time
    from datetime import datetime
    timestamp = datetime.utcnow()
    
    # Hash structure: timestamp|data|voter_vid|prev_hash
    block_string = f"{timestamp.isoformat()}|{data}|{voter_vid}|{prev_hash}"
    block_hash = sha256(block_string)
    
    new_block = Blockchain(
        timestamp=timestamp,
        data=data,
        voter=voter_vid,
        prev_hash=prev_hash,
        hash=block_hash
    )
    
    db.session.add(new_block)
    db.session.commit()
    
    return new_block

def verify_chain():
    """Validate prev_hash links and mathematically recompute hashes for the entire chain."""
    blocks = Blockchain.query.order_by(Blockchain.id.asc()).all()
    if len(blocks) <= 1:
        return True, -1
        
    for i in range(1, len(blocks)):
        current = blocks[i]
        previous = blocks[i-1]
        
        # 1. Validate Chain Link
        if current.prev_hash != previous.hash:
            return False, current.id
            
        # 2. Strict Re-hashing Tamper Detection
        expected_string = f"{current.timestamp.isoformat()}|{current.data}|{current.voter}|{current.prev_hash}"
        expected_hash = sha256(expected_string)
        if current.hash != expected_hash:
            return False, current.id
            
    return True, -1
