import numpy as np
from backend.database.models import Voter
import json

FACE_MATCH_THRESHOLD = 0.56
DUP_CHECK_THRESHOLD = 0.45

def euclidean_distance(desc1, desc2):
    """Calculate Euclidean distance between two 128-d descriptors."""
    a = np.array(desc1)
    b = np.array(desc2)
    return np.linalg.norm(a - b)

def match_face(descriptor):
    """Iterate voters, find best match under FACE_MATCH_THRESHOLD."""
    voters = Voter.query.all()
    best_match = None
    min_dist = float('inf')
    
    for v in voters:
        try:
            v_desc = json.loads(v.descriptor)
            if len(v_desc) == 128:
                dist = euclidean_distance(descriptor, v_desc)
                if dist < min_dist:
                    min_dist = dist
                    best_match = v
        except:
            continue
            
    if best_match and min_dist <= FACE_MATCH_THRESHOLD:
        return best_match, min_dist
    return None, min_dist

def check_duplicate_face(descriptor):
    """Check if face distance is less than DUP_CHECK_THRESHOLD."""
    voters = Voter.query.all()
    for v in voters:
        try:
            v_desc = json.loads(v.descriptor)
            if len(v_desc) == 128:
                dist = euclidean_distance(descriptor, v_desc)
                if dist < DUP_CHECK_THRESHOLD:
                    return True # Duplicate found
        except:
            continue
    return False

# Stubs for real logic if using face_recognition library directly on server:
def extract_descriptor(image_bytes):
    """Stub: Use face_recognition.face_encodings(image)[0]"""
    # import face_recognition
    # img = face_recognition.load_image_file(image_file)
    # encodings = face_recognition.face_encodings(img)
    # return encodings[0].tolist() if encodings else None
    pass
