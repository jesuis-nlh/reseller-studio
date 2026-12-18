# Reseller Studio

App điện thoại (PWA) để chuẩn bị tin đăng đồ second hand cho Vinted, Leboncoin, eBay.

## Làm được gì

1. **Ảnh**: chụp theo gợi ý góc, rồi bấm "Làm đẹp ảnh": tách nền, nền trắng, căn khung 3:4, cân sáng, làm nét. Không xóa vết lỗi trên sản phẩm (để mô tả trung thực).
2. **Tin đăng**: Claude đọc ảnh + ghi chú, soạn tiêu đề, mô tả tiếng Pháp, hãng, size, tình trạng, hashtag, gợi ý giá.
3. **Đăng tay**: lưu ảnh về máy, copy từng trường vào app Vinted / Leboncoin. App **không** tự đăng vì các sàn này cấm công cụ tự động.
4. **Kho + lãi**: trạng thái từng món, đã đăng ở đâu, bán bao nhiêu, lãi thật; nhắc gỡ tin trên sàn còn lại.
5. **Trả lời khách**: dán tin nhắn khách, Claude soạn câu trả lời theo giọng và chính sách của shop; bạn tự gửi.

Dữ liệu (ảnh, kho) lưu trong trình duyệt của điện thoại (IndexedDB). Chưa có đồng bộ giữa các máy.

## Chạy thử trên máy

```bash
npm install
npm run dev          # giao diện, chưa có AI
npx vercel dev       # giao diện + /api/claude (cần biến môi trường bên dưới)
```

## Triển khai (Vercel, gói miễn phí)

1. Import repo này vào Vercel (framework: Vite).
2. Thêm biến môi trường:
   - `ANTHROPIC_API_KEY`: key từ console.anthropic.com (trả theo lượng dùng).
   - `APP_PASSCODE`: một mật khẩu tự đặt, để người lạ không dùng key của bạn.
   - `CLAUDE_MODEL` (tùy chọn): mặc định `claude-haiku-5-5`.
3. Mở link trên điện thoại → "Thêm vào màn hình chính". Vào Cài đặt, nhập mã truy cập.

## Ghi chú kỹ thuật

- Vite + React + TypeScript, `vite-plugin-pwa`.
- Tách nền chạy ngay trên điện thoại bằng `@imgly/background-removal` (ONNX, lần đầu tải mô hình khoảng 40 MB). Thư viện này dùng giấy phép **AGPL-3.0**: dùng riêng thì không sao, nhưng nếu sau này phát hành app cho người khác thì phải công khai mã nguồn hoặc mua giấy phép thương mại.
- `api/claude.ts` là Vercel Function duy nhất giữ API key.
