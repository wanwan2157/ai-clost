"""Test qwen-image-edit / wanx2.1-imageedit-v1 model with base64 input."""
import base64
import json
import os
import urllib.request

API_KEY = "sk-479b043ff4aa49258f5e9a0b3e0a9a83"
PERSON = os.path.join(os.path.dirname(__file__), "..", "public", "garments", "g-white-linen-shorts.jpg")
GARMENT = os.path.join(os.path.dirname(__file__), "..", "public", "garments", "g-burgundy-cashmere-sweater.jpg")

def to_data_url(path):
    with open(path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    return f"data:image/jpeg;base64,{b64}"

# Try OpenAI-compatible format with qwen-image-edit
body = {
    "model": "qwen-image-edit",
    "messages": [
        {
            "role": "user",
            "content": [
                {"type": "image_url", "image_url": {"url": to_data_url(PERSON)}},
                {"type": "image_url", "image_url": {"url": to_data_url(GARMENT)}},
                {"type": "text", "text": "Replace the clothing worn by the person in the first image with the garment shown in the second image. Keep the person's face, hair, body pose and background unchanged."}
            ]
        }
    ]
}

req = urllib.request.Request(
    "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    data=json.dumps(body).encode(),
    headers={"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"},
    method="POST"
)

try:
    with urllib.request.urlopen(req, timeout=180) as resp:
        data = json.loads(resp.read())
        print("SUCCESS!")
        print(json.dumps(data, indent=2, ensure_ascii=False)[:3000])
except urllib.error.HTTPError as e:
    print(f"HTTP {e.code}")
    print(e.read().decode()[:2000])
except Exception as e:
    print(f"Error: {e}")
