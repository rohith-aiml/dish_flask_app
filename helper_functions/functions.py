import json

def parse_json_from_string(json_string):
    return json.loads(json_string)

def extract_metadata_value(metadata, key):
    field_data = metadata.get(key, {})
    if not isinstance(field_data, dict):
        return None
        
    # Check for $eq
    val_eq = field_data.get("$eq")
    if val_eq:
        return val_eq
    
    # Check for $in
    val_in = field_data.get("$in")
    if val_in and isinstance(val_in, list) and len(val_in) > 0:
        return val_in[0]
        
    return None