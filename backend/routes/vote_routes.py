from flask import Blueprint, request, jsonify, session
from backend.database.models import db, Candidate, Voter, SecurityLog
from backend.services.blockchain_service import add_vote_block
from backend.utils.helpers import success_response, error_response
from backend.utils.security import token_required
from datetime import datetime

vote_bp = Blueprint('vote', __name__)

@vote_bp.route('/candidates', methods=['GET'])
def get_candidates():
    cands = Candidate.query.all()
    res = []
    for c in cands:
        res.append({
            'id': c.id,
            'name': c.name,
            'party': c.party,
            'bio': c.bio,
            'qualification': c.qualification,
            'experience': c.experience,
            'photo_url': c.photo_url
        })
    return jsonify(success_response(res))

@vote_bp.route('/submit', methods=['POST'])
@token_required
def submit_vote():
    voter_id = request.json.get('voter_id')
    candidate_id = request.json.get('candidate_id')
    
    if not voter_id or not candidate_id:
        return error_response("Missing data", 400)
        
    voter = Voter.query.get(voter_id)
    candidate = Candidate.query.get(candidate_id)
    
    if not voter or not candidate:
        return error_response("Invalid voter or candidate", 400)
        
    if voter.voted:
        return error_response("Already voted", 403)
        
    # Transactional
    try:
        candidate.votes += 1
        voter.voted = True
        voter.voted_for = candidate.id
        voter.voted_at = datetime.utcnow()
        
        # Build block
        block = add_vote_block(voter.vid, candidate.id)
        
        log = SecurityLog(event="VOTE_CAST_BACKEND", detail=f"Voter {voter.vid} block {block.id}", result="green")
        db.session.add(log)
        
        db.session.commit()
        return jsonify(success_response({"receipt": block.hash}, "Vote Cast"))
    except Exception as e:
        db.session.rollback()
        return error_response(str(e), 500)

@vote_bp.route('/results', methods=['GET'])
def get_results():
    cands = Candidate.query.order_by(Candidate.votes.desc()).all()
    total = sum(c.votes for c in cands)
    
    res = []
    for c in cands:
        res.append({
            'id': c.id,
            'name': c.name,
            'party': c.party,
            'votes': c.votes,
            'percentage': round((c.votes/total)*100, 1) if total > 0 else 0
        })
        
    return jsonify(success_response({"total": total, "candidates": res}))
