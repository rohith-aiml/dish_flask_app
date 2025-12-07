from flask import Flask, render_template, request, jsonify
import json
import re
import pandas as pd
from helper_functions.functions import parse_json_from_string,extract_metadata_value



app = Flask(__name__)

# Load data from CSV files 
try:
    df1 = pd.read_csv('./data/redis_cache_dish.csv', on_bad_lines='skip', engine='python')
except Exception as e:
    print(f"Error reading CSV: {e}")
    df1 = pd.DataFrame()

url = "https://www.dropbox.com/scl/fi/folbrrrpechghsz4g4uxe/conntent_id_details.csv?rlkey=xjzrg9l55qskzlszrzkbjegpk&st=o9f7d4ts&dl=1"

try:
    #df2 = pd.read_parquet('./content_id_details.parquet', engine='pyarrow')
    df2 = pd.read_csv(url,on_bad_lines='skip', engine='python')
except Exception as e:
    print(f"Error reading Parquet: {e}")
    df2 = pd.DataFrame()

# Prepare content details from df2
content_details = {}
if not df2.empty:
    for index, row in df2.iterrows():
        content_details[row['contentid']] = {
            "name": row['contentname'],
            "image_url": row['imgurl'],
            "contenttype": row['contenttype'] if 'contenttype' in row else None
        }

processed_data = []
content_id_full_details = {}

if not df1.empty:
    for index, row in df1.iterrows():
        try:
            if not isinstance(row['key'], str):
                continue
                
            key_part_raw = row['key'].split('{', 1)
            
            # Ensure valid format
            if len(key_part_raw) < 2:
                continue
            
            metadata_str = '{' + key_part_raw[1]
            metadata = parse_json_from_string(metadata_str)

            # Robust extraction using helper function
            item_genre = extract_metadata_value(metadata, "genre")
            item_language = extract_metadata_value(metadata, "language")
            item_contenttype = extract_metadata_value(metadata, "contenttype")
            
            content_ids = parse_json_from_string(row['value'])
            
            # print(f"DEBUG: Processing item - Genre: {item_genre}, Content Type: {item_contenttype}, Language: {item_language}")

            processed_data.append({
                "genre": item_genre,
                "contenttype": item_contenttype,
                "language": item_language,
                "content_ids": content_ids
            })

            for cid in content_ids:
                if cid not in content_id_full_details:
                    cid_details_from_df2 = content_details.get(cid, {})
                    content_id_full_details[cid] = {
                        "genre": item_genre, 
                        "contenttype": cid_details_from_df2.get("contenttype", None), 
                        "language": item_language, 
                        "name": cid_details_from_df2.get("name", ""),
                        "image_url": cid_details_from_df2.get("image_url", "")
                    }
        except Exception as e:
            # print(f"Error processing row {index}: {e}")
            continue

all_genres = sorted(list(set([item["genre"] for item in processed_data if item["genre"] and item["genre"] != "unknown"])))
# print(f"DEBUG: All Genres: {all_genres}")
all_content_types = sorted(list(set([item["contenttype"] for item in processed_data if item["contenttype"] and item["contenttype"] != "unknown"])))
# print(f"DEBUG: All Content Types: {all_content_types}")
all_languages = sorted(list(set([item["language"] for item in processed_data if item["language"]])))
# print(f"DEBUG: All Languages: {all_languages}")

@app.route("/")
def index():
    return render_template("index.html", genres=all_genres, content_types=all_content_types, languages=all_languages)

@app.route("/api/search")
def search():
    genre_filter = request.args.get('genre')
    contenttype_filter = request.args.get('contenttype')
    language_filter = request.args.get('language')

    print(f"DEBUG: Received search filters - Genre: {genre_filter}, Content Type: {contenttype_filter}, Language: {language_filter}")

    filtered_content_ids = []
    combination_found = False

    for item in processed_data:
        # Filter matching logic
        # Note: 'in' operator for genre/language allows partial matches, '==' for contenttype is strict
        match_genre = (not genre_filter) or (item["genre"] and genre_filter.lower() in item["genre"].lower())
        match_contenttype = (not contenttype_filter) or (item["contenttype"] and contenttype_filter.lower() == item["contenttype"].lower())
        match_language = (not language_filter) or (item["language"] and language_filter.lower() in item["language"].lower())

        if match_genre and match_contenttype and match_language:
            combination_found = True
            filtered_content_ids.extend(item["content_ids"])
    
    print(f"DEBUG: Combination found status: {combination_found}")

    if not combination_found:
        return jsonify({"message": "combination is not found in redis cache"})

    # Deduplicate IDs
    unique_content_ids = list(dict.fromkeys(filtered_content_ids))
    # print(f"DEBUG: Unique content IDs: {unique_content_ids}")

    results = []
    for cid in unique_content_ids:
        if cid in content_id_full_details:
            full_details = content_id_full_details[cid]
            results.append({
                "contentId": cid,
                "name": full_details["name"],
                "image_url": full_details["image_url"],
                "contenttype": str(full_details["contenttype"]) if full_details["contenttype"] else None
            })
    
    return jsonify(results)

if __name__ == "__main__":
    app.run(debug=True)
