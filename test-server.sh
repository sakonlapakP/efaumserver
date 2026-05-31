#!/bin/bash

# ตั้งค่าตัวแปร
API_URL="http://localhost:3000/announce"
API_KEY="efaum-secret-key-789"

echo "------------------------------------------------"
echo "🚀 เริ่มต้นการทดสอบ EfAum-Server"
echo "------------------------------------------------"

# 1. ทดสอบส่งข้อความปกติ (ภาษาไทย)
echo "Case 1: ทดสอบภาษาไทย..."
curl -X POST $API_URL \
     -H "Content-Type: application/json" \
     -d "{\"project\": \"Supernumber\", \"message\": \"สวัสดีครับพี่อั้ม การทดสอบครั้งที่หนึ่งสำเร็จ\", \"apiKey\": \"$API_KEY\"}"
echo -e "\n"

# 2. ทดสอบ API Key ผิด
echo "Case 2: ทดสอบ API Key ผิด (ต้อง Error 401)..."
curl -X POST $API_URL \
     -H "Content-Type: application/json" \
     -d "{\"project\": \"Hack\", \"message\": \"แฮกเกอร์กำลังบุก!\", \"apiKey\": \"wrong-key\"}"
echo -e "\n"

# 3. ทดสอบระบบคิว (ส่ง 3 ข้อความรัวๆ - เครื่องต้องพูดทีละประโยค)
echo "Case 3: ทดสอบระบบ Queue (ส่ง 3 ข้อความรวด)..."
curl -s -X POST $API_URL -H "Content-Type: application/json" -d "{\"project\": \"Queue Test\", \"message\": \"ข้อความที่หนึ่ง\", \"apiKey\": \"$API_KEY\"}" > /dev/null
curl -s -X POST $API_URL -H "Content-Type: application/json" -d "{\"project\": \"Queue Test\", \"message\": \"ข้อความที่สอง\", \"apiKey\": \"$API_KEY\"}" > /dev/null
curl -s -X POST $API_URL -H "Content-Type: application/json" -d "{\"project\": \"Queue Test\", \"message\": \"ข้อความที่สาม\", \"apiKey\": \"$API_KEY\"}" > /dev/null
echo "ส่งข้อความลงคิวเรียบร้อยแล้ว ลองฟังเสียงดูครับ"
echo -e "\n"

echo "------------------------------------------------"
echo "✅ จบการทดสอบ"
echo "------------------------------------------------"
