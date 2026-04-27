import json

def parse_descriptor(descriptor_str):
    """Parses JSON list to python array."""
    try:
        return json.loads(descriptor_str)
    except:
        return []

def format_descriptor(descriptor_array):
    """Formats python array to JSON string."""
    return json.dumps(descriptor_array)

def success_response(data=None, message="Success"):
    res = {'status': 'success', 'message': message}
    if data is not None:
        res['data'] = data
    return res

def error_response(message="Error", code=400):
    return {'status': 'error', 'message': message}, code
