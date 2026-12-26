# Giáng sinh có em

Một thiệp Giáng sinh có thư tay, tuyết rơi, trò hứng trái tim trong 25 giây và sổ điều ước. Điểm cao và lời nhắn được lưu trên SQL Server theo liên kết của hai người.

## Chạy trên Windows

Cần Node.js 22.13 trở lên, SQL Server Express và `sqlcmd`. Cấu hình mặc định kết nối `SQLEXPRESS` trên máy đang chạy web bằng tài khoản Windows hiện tại.

```powershell
sqlcmd -S 'lpc:.\SQLEXPRESS' -E -b -i '.\server\schema.sql'
npm.cmd start
```

Mở [web Giáng sinh](http://localhost:1225/). Lệnh SQL tạo cơ sở dữ liệu riêng `GiangSinhCuaMinh` và có thể chạy lại. Nếu dùng máy chủ SQL Server khác, sao chép `.env.example` thành `.env`, cập nhật `SQL_CONNECTION_STRING` và chạy `server/schema.sql` trên máy chủ đó. `.env` chỉ dùng trên máy chạy web.

## Mở bằng iPad hoặc điện thoại

1. Dừng phiên Node.js đang chạy, rồi mở web cho thiết bị trong mạng nội bộ bằng PowerShell.

   ```powershell
   $env:HOST = '0.0.0.0'
   npm.cmd start
   ```

2. Cho máy tính và thiết bị vào cùng Wi-Fi. Dùng `ipconfig` xem địa chỉ IPv4 của máy tính, rồi mở `http://ĐỊA-CHỈ-IP:1225` trên thiết bị. Nếu Windows hỏi quyền truy cập mạng, chọn mạng riêng mà hai thiết bị đang dùng.
3. Trên trang vừa mở bằng địa chỉ IP, bấm **Chia sẻ** và gửi đúng liên kết đó. Người nhận mở cùng liên kết sẽ thấy chung kỷ lục và sổ điều ước. Ai có liên kết đều có thể xem và gửi lời nhắn trong trang đó.

Khi cần mở qua Internet, hãy triển khai ứng dụng trên máy Windows có Node.js và kết nối được SQL Server, với HTTPS ở đầu truy cập. Repo GitHub chứa mã nguồn của trang.

## Sửa lời chúc

Mở `public/thu.js` để đổi tên người nhận, lời xưng hô, nội dung thư và chữ ký. Tiêu đề và lời chúc trên trang chính nằm trong `public/index.html`.
