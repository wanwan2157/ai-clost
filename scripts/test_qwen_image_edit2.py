"""Test qwen-image-edit using DashScope native multimodal generation."""
import base64
import json
import os
import time
import urllib.request

API_KEY = "sk-479b043ff4aa49258f5e9a0b3e0a9a83"
PERSON = os.path.join(os.path.dirname(__file__), "..", "public", "garments", "g-white-linen-shorts.jpg")
GARMENT = os.path.join(os.path.dirname(__file__), "..", "public", "garments", "g-burgundy-cashmere-sweater.jpg")

def to_data_url(path):
    with open(path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    return f"data:image/jpeg;base64,{b64}"

# Use DashScope native multimodal-generation with qwen-image-edit
body = {
    "model": "qwen-image-edit",
    "input": {
        "messages": [
            {
                "role": "user",
                "content": [
                    {"image": to_data_url(PERSON)},
                    {"image": to_data_url(GARMENT)},
                    {"text": "Replace the top garment worn by the person in the first image with the burgundy sweater from the second image. Keep face, hair, pose and background unchanged."}
                ]
            }
        ]
    },
    "parameters": {
        "negative_prompt": "low quality, blurry, distorted face"
    }
}

req = urllib.request.Request(
    "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation",
    data=json.dumps(body).encode(),
    headers={
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    },
    method="POST"
)

try:
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read())
        print("Submit response:")
        print(json.dumps(data, indent=2, ensure_ascii=False)[:1500])
        task_id = data.get("output", {}).get("task_id")
        if task_id:
            print(f"\n--- Polling task {task_id} ---")
            for i in range(40):
                time.sleep(3)
                pr = urllib.request.Request(
                    f"https://dashscope.aliyuncs.com/api/v1/tasks/{task_id}",
                    headers={"Authorization": f"Bearer {API_KEY}"}
                )
                with urllib.request.urlopen(pr, timeout=30) as pres:
                    pdata = json.loads(pres.read())
                    status = pdata.get("output", {}).get("task_status")
                    print(f"[{i}] status={status}")
                    if status in ("SUCCEEDED", "FAILED", "UNKNOWN"):
                        print(json.dumps(pdata, indent=2, ensure_ascii=False)[:2000])
                        break
except urllib.error.HTTPError as e:
    print(f"HTTP {e.code}")
    print(e.read().decode()[:2000])
except Exception as e:
    print(f"Error: {e}")
