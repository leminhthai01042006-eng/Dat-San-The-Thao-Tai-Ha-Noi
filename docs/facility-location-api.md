# Tọa độ cụm sân

`GET /api/facilities` và `GET /api/facilities/mine` trả thêm `latitude`, `longitude`. Các giá trị là chuỗi thập phân hoặc `null`. Danh sách công khai cũng trả `city` để App hiển thị địa chỉ.

`POST /api/facilities` và `PUT /api/facilities/:facilityId` nhận hai trường dạng số JSON hoặc cùng là `null`. Vĩ độ nằm trong khoảng −90 đến 90, kinh độ trong khoảng −180 đến 180. Máy chủ lưu đến 7 chữ số thập phân. Gửi cả hai trường là `null` để xóa ghim. Nếu bỏ cả hai trường, POST tạo cụm chưa có ghim và PUT giữ nguyên ghim cũ. Quyền sửa cụm vẫn áp dụng theo chủ sở hữu.

App Search đọc tọa độ từ bản ghi cụm sân, giữ địa chỉ chữ cho mọi bản ghi và chỉ hiện **Xem địa chỉ** khi có đủ tọa độ hợp lệ. Nút dùng Google Maps Search với tham số `api=1` và `query=<vĩ độ>,<kinh độ>`.
