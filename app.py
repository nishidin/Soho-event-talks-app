from flask import Flask, jsonify, render_template
import urllib.request
import xml.etree.ElementTree as ET
import re
from datetime import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_entry_content(content_text):
    """
    Parses the HTML content inside the Atom entry feed.
    The feed content contains one or more <h3> headings representing the release type,
    followed by the paragraphs detailing that release.
    """
    if not content_text:
        return [{"type": "General", "text": ""}]
    
    # Clean up whitespace and newlines for easier regex matching
    content_clean = content_text.strip()
    
    # Find all h3 headings in the text
    matches = list(re.finditer(r'<h3>(.*?)</h3>', content_clean, re.IGNORECASE))
    if not matches:
        return [{"type": "General", "text": content_clean}]
    
    items = []
    for idx, match in enumerate(matches):
        item_type = match.group(1).strip()
        start_pos = match.end()
        end_pos = matches[idx+1].start() if idx + 1 < len(matches) else len(content_clean)
        item_text = content_clean[start_pos:end_pos].strip()
        items.append({
            "type": item_type,
            "text": item_text
        })
    return items

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        # Fetch the XML feed from Google Cloud Platform
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'BigQueryReleaseMonitor/1.0 (Flask Dashboard)'}
        )
        # Timeout of 12 seconds to prevent long page hangs
        with urllib.request.urlopen(req, timeout=12) as response:
            xml_data = response.read()
            
        namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(xml_data)
        
        # Get overall feed info
        feed_title_node = root.find('atom:title', namespaces)
        feed_title = feed_title_node.text if feed_title_node is not None else "BigQuery - Release notes"
        
        feed_updated_node = root.find('atom:updated', namespaces)
        feed_updated = feed_updated_node.text if feed_updated_node is not None else ""
        
        entries = root.findall('atom:entry', namespaces)
        all_release_items = []
        
        for entry in entries:
            # Parse individual Atom elements
            entry_title_node = entry.find('atom:title', namespaces)
            entry_title = entry_title_node.text if entry_title_node is not None else "Unknown Date"
            
            entry_id_node = entry.find('atom:id', namespaces)
            entry_id = entry_id_node.text if entry_id_node is not None else ""
            
            entry_updated_node = entry.find('atom:updated', namespaces)
            entry_updated = entry_updated_node.text if entry_updated_node is not None else ""
            
            link_elem = entry.find('atom:link', namespaces)
            entry_link = ""
            if link_elem is not None:
                entry_link = link_elem.get('href') or ""
                
            content_elem = entry.find('atom:content', namespaces)
            content_text = content_elem.text if content_elem is not None else ""
            
            # Segment content by <h3> headers
            parsed_items = parse_entry_content(content_text)
            
            for index, item in enumerate(parsed_items):
                # Generate a unique key for bookmarks/anchors by appending type and index to the entry ID
                sanitized_type = item['type'].lower().replace(' ', '_')
                sub_id = f"{entry_id}#{sanitized_type}_{index}"
                
                all_release_items.append({
                    "id": sub_id,
                    "date_str": entry_title,       # e.g., "July 06, 2026"
                    "date_iso": entry_updated,     # ISO timestamp for sorting and date comparisons
                    "link": entry_link,
                    "type": item['type'],          # e.g., "Feature", "Change", "Deprecation"
                    "content": item['text']        # Safe HTML content inside
                })
                
        return jsonify({
            "status": "success",
            "feed_title": feed_title,
            "feed_updated": feed_updated,
            "releases": all_release_items
        })
        
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print("Backend Parsing Error:")
        print(error_details)
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Run local dev server
    app.run(debug=True, host='127.0.0.1', port=5000)
