

(function (root) {
  'use strict';

  var GROUPS = [

    { id: 'vietnam', name: 'Việt Nam', weight: 55, items: [
      { t: 'Hạ Long, nơi rồng đáp xuống biển', s: 'Gần hai nghìn hòn đảo đá vôi nhô lên giữa làn nước xanh ngọc, một di sản thiên nhiên thế giới của Việt Nam.', c: 'Vịnh Hạ Long lúc bình minh' },
      { t: 'Phố cổ Hội An lên đèn', s: 'Mái ngói rêu phong, đèn lồng đủ màu và dòng Hoài lặng lẽ, nơi thời gian như đi chậm lại.', c: 'Đèn lồng phố Hội' },
      { t: 'Tràng An, non nước hữu tình', s: 'Thuyền nan len qua những hang đá, hai bên là núi non và đồng lúa của đất cố đô Hoa Lư.', c: 'Bến thuyền Tràng An' },
      { t: 'Mù Cang Chải mùa lúa chín', s: 'Những thửa ruộng bậc thang vàng óng ôm lấy sườn núi, bức tranh do bao thế hệ người Mông vẽ nên.', c: 'Ruộng bậc thang mùa vàng' },
      { t: 'Non xanh nước biếc như tranh hoạ đồ', s: '"Đường vô xứ Nghệ quanh quanh / Non xanh nước biếc như tranh hoạ đồ." — ca dao', c: 'Đường vô xứ Nghệ' },
      { t: 'Mã Pí Lèng, con đèo giữa mây', s: 'Dưới vực sâu là dòng Nho Quế xanh như một sợi chỉ, trên cao là cao nguyên đá Đồng Văn.', c: 'Sông Nho Quế từ đỉnh đèo' },
      { t: 'Tiếng chuông Trấn Vũ, canh gà Thọ Xương', s: '"Gió đưa cành trúc la đà / Tiếng chuông Trấn Vũ, canh gà Thọ Xương." — ca dao Hà Nội', c: 'Hồ Tây buổi sớm' },
      { t: 'Rủ nhau chơi khắp Long Thành', s: '"Rủ nhau chơi khắp Long Thành / Ba mươi sáu phố rành rành chẳng sai." — ca dao', c: 'Một góc phố cổ Hà Nội' },
      { t: 'Một bát phở, cả buổi sáng Hà Nội', s: 'Nước dùng trong veo ninh từ xương, bánh phở mềm, thêm lát chanh, chút ớt là đủ bắt đầu ngày mới.', c: 'Phở bò gánh đầu ngõ' },
      { t: 'Bánh mì, ổ nhỏ chuyện lớn', s: 'Vỏ giòn rụm, nhân pate, chả, rau thơm và chút nước sốt: món ăn đường phố đi khắp thế giới.', c: 'Xe bánh mì vỉa hè' },
      { t: 'Bún chả, khói than trưa Hà Nội', s: 'Chả nướng thơm mùi than hoa, bát nước chấm chua ngọt và đĩa bún trắng: bữa trưa quen thuộc của người Hà Nội.', c: 'Chả nướng than hoa' },
      { t: 'Cà phê trứng, ngọt như lời mời', s: 'Lớp kem trứng đánh bông béo ngậy phủ trên cà phê đậm, một cách uống rất riêng của phố cổ.', c: 'Cà phê trứng phố cổ' },
      { t: 'Bánh xèo kêu xèo xèo trên chảo', s: 'Vỏ vàng giòn, nhân tôm thịt giá đỗ, cuốn rau sống chấm nước mắm chua ngọt.', c: 'Chảo bánh xèo miền Tây' },
      { t: 'Cơm tấm Sài Gòn, sườn nướng thơm lừng', s: 'Hạt gạo tấm, miếng sườn nướng, bì, chả trứng và chén mỡ hành: bữa sáng no nê của người Sài Gòn.', c: 'Dĩa cơm tấm sườn bì chả' },
      { t: 'Bún bò Huế, cay nồng đất cố đô', s: 'Nước dùng thơm sả, mắm ruốc, sợi bún to và miếng giò heo: hương vị mạnh mẽ như người xứ Huế.', c: 'Tô bún bò buổi sáng' },
      { t: 'Vốn xưng nền văn hiến đã lâu', s: '"Như nước Đại Việt ta từ trước, vốn xưng nền văn hiến đã lâu." — Nguyễn Trãi, Bình Ngô đại cáo', c: 'Văn Miếu – Quốc Tử Giám' },
      { t: 'Áo dài, nét duyên không tuổi', s: 'Tà áo mềm mại bay trong gió, vừa kín đáo vừa thanh thoát, hình ảnh quen thuộc của người phụ nữ Việt.', c: 'Tà áo dài ngày Tết' },
      { t: 'Tết về trong mâm ngũ quả', s: 'Bánh chưng xanh, câu đối đỏ, cành đào cành mai: Tết là lúc mọi con đường đều dẫn về nhà.', c: 'Mâm cỗ ngày Tết' },
      { t: 'Múa rối nước, phép màu trên ao làng', s: 'Những con rối gỗ lướt trên mặt nước theo tiếng trống, tiếng chèo: một nghệ thuật sinh ra từ đồng ruộng.', c: 'Sân khấu rối nước' },
      { t: 'Người ơi người ở đừng về', s: 'Câu hát quan họ Bắc Ninh níu chân người ở lại, một di sản văn hoá phi vật thể của nhân loại.', c: 'Liền anh liền chị quan họ' },
      { t: 'Uống nước nhớ nguồn', s: 'Câu tục ngữ ngắn gọn nhắc mỗi người Việt biết ơn những gì mình đang có. — tục ngữ', c: 'Giếng làng' },
      { t: 'Chữ tâm kia mới bằng ba chữ tài', s: '"Thiện căn ở tại lòng ta / Chữ tâm kia mới bằng ba chữ tài." — Nguyễn Du, Truyện Kiều', c: 'Trang Truyện Kiều' }
    ] },
    { id: 'phutho', name: 'Phú Thọ', weight: 14, items: [
      { t: 'Nhớ ngày giỗ Tổ mùng mười tháng ba', s: '"Dù ai đi ngược về xuôi / Nhớ ngày giỗ Tổ mùng mười tháng ba." — ca dao', c: 'Đền Hùng, núi Nghĩa Lĩnh' },
      { t: 'Phú Thọ, đất Tổ Vua Hùng', s: 'Nơi khởi nguồn của nhà nước Văn Lang, nơi mỗi người Việt đều có một chốn để trở về.', c: 'Đường lên Đền Thượng' },
      { t: 'Hát Xoan, câu hát cửa đình', s: 'Làn điệu cổ của vùng đất Tổ, được UNESCO ghi danh là di sản văn hoá phi vật thể của nhân loại.', c: 'Phường Xoan bên sân đình' },
      { t: 'Ngã ba Bạch Hạc, nơi ba sông gặp nhau', s: 'Sông Đà, sông Thao, sông Lô hợp lưu ở Việt Trì, thành phố ngã ba sông của Phú Thọ.', c: 'Ngã ba sông Việt Trì' },
      { t: 'Bưởi Đoan Hùng, ngọt thanh đất Tổ', s: 'Múi bưởi mọng nước, vị ngọt thanh, đặc sản mang tên một vùng quê Phú Thọ.', c: 'Vườn bưởi Đoan Hùng' },
      { t: 'Đồi chè Long Cốc, sóng xanh trên núi', s: 'Hàng trăm quả đồi chè nối nhau như những chiếc bát úp, đẹp nhất lúc sương sớm còn vương.', c: 'Đồi chè Long Cốc, Tân Sơn' }
    ] },
    { id: 'designer', name: 'Nghề design', weight: 13, items: [
      { t: 'Logo to lên, nhưng nhỏ lại một chút', s: 'Làm dâu trăm họ là nghề của chúng ta. Hít thở, mở file mới, lưới vẫn ở đây chờ bạn.', c: 'logo_final_final_v7.ai' },
      { t: 'Cứ căn lề, đời sẽ thẳng hàng', s: 'Deadline có thể lệch, khách có thể đổi ý, nhưng gutter thì lúc nào cũng đều.', c: 'Một lưới 12 cột đáng tin cậy' },
      { t: 'Thêm chút "wow" nữa em ơi', s: 'Không sao, "wow" nằm ở khoảng trắng. Bớt một thứ, thêm một khoảng thở, thế là wow.', c: 'Khoảng trắng cũng là thiết kế' },
      { t: 'Có công mài sắt, có ngày nên kim', s: 'Bản thứ mười bảy rồi sẽ là bản được duyệt. Cố lên designer! — tục ngữ, phiên bản dân thiết kế', c: 'Bản phác lần thứ 17' },
      { t: 'Cho cái màu nó vui vui lên', s: 'Màu vui là màu đúng hệ, đúng tương phản, in ra không bị bệt. Phần còn lại cứ để Màu CMYK lo.', c: 'Bảng màu chưa được duyệt' },
      { t: 'Sửa lần cuối, thật sự là lần cuối', s: 'Lưu thành bản mới, đặt tên có ngày tháng, và nhớ: Ctrl+S là người bạn tốt nhất của bạn.', c: 'Ctrl + S, Ctrl + S, Ctrl + S' },
      { t: 'Ngồi im, để lưới lo', s: 'Chọn một lưới, bấm một nút, uống ngụm cà phê. Việc căn hàng để SCCTLM Vector làm.', c: 'Designer và tách cà phê' }
    ] },

    { id: 'viral', name: 'Viral', weight: 15, items: [
      { t: 'Nếu cả đời không rực rỡ thì sao?', s: 'Thì vẫn căn lề cho đẹp. Không phải bản thiết kế nào cũng cần neon, có những bản chỉ cần đúng lưới.', c: 'Một layout rất bình yên' },
      { t: 'Hồi chiều trời mưa.', s: 'Nên file vẫn chưa xuất, nhưng lưới thì đã dựng xong từ sáng.', c: 'Cửa sổ studio chiều mưa' },
      { t: 'Chiếc xe Rolls Royce Phantom lướt đi như một bóng ma.', s: 'Cũng như con trỏ của designer lúc 2 giờ sáng, lướt qua từng điểm neo không một tiếng động.', c: 'Đường cong mượt như siêu elip' },
      { t: 'Khá niche.', s: 'Lời nhận xét của khách sau khi xem bộ nhận diện dùng font serif cổ điển và 80% khoảng trắng.', c: 'Moodboard "khá niche"' },
      { t: 'Alo, kẻ hèn lương tháng 21 triệu xin nghe.', s: 'Dạ vâng, em nhận sửa logo lần thứ chín ạ. Mai em gửi file nhé.', c: 'Điện thoại rung lúc nửa đêm' },
      { t: 'Cảnh báo có hát.', s: 'Cảnh báo có lưới baseline. Ai không thích chữ thẳng hàng xin rời khỏi artboard.', c: 'Studio mở nhạc to' },
      { t: 'Đi làm công ty không em xin cho?', s: 'Chỗ làm có lưới 12 cột, máy in A3 và một chiếc ghế công thái học. Lương thì… để nói sau.', c: 'Bàn làm việc gọn gàng' },
      { t: 'Cổ điển, tôn trọng.', s: 'Lề Book Canon, chữ có chân, khoảng trắng rộng. Có những thứ không bao giờ lỗi mốt.', c: 'Trang sách in typo' },
      { t: 'Chị Liễu, chị thắng rồi đấy, nhưng em chưa bao giờ thua.', s: 'Khách chọn phương án A, nhưng phương án B vẫn nằm trong portfolio của em.', c: 'Hai phương án cạnh nhau' },
      { t: 'Đừng bao giờ khinh thường một bông hoa chưa nở.', s: 'Cũng đừng khinh thường một bản phác vẽ trên giấy ăn. Biết đâu nó thành logo nghìn đô.', c: 'Bản phác trên giấy ăn' },
      { t: 'Dịch cabin.', s: 'Khách nói: "Cho nó sang mà gần gũi, nổi mà tinh tế". Designer dịch cabin: "Thêm khoảng trắng".', c: 'Brief của khách' },
      { t: 'Dạ, gỗ xà cừ ạ.', s: 'Còn đây là lưới module 6 × 8 ạ, chắc chắn không kém gì gỗ.', c: 'Mặt bàn gỗ trong studio' },
      { t: 'Dự án ma.', s: 'Brief gửi lúc 11 giờ đêm, deadline 8 giờ sáng, và không ai biết ai là người duyệt.', c: 'Thư mục "du_an_moi (3)"' },
      { t: 'Nghèo cho sạch, rách cho slay.', s: 'File ít layer nhưng đặt tên đàng hoàng, lưới đơn giản nhưng căn đúng từng điểm.', c: 'Layers panel gọn gàng' },
      { t: 'Đủ wow rồi.', s: 'Câu mọi designer muốn nghe sau bản sửa thứ năm. Nếu chưa wow, hãy thử bớt đi một thứ.', c: 'Bản được duyệt' },
      { t: 'Hey Siri, tua về chủ nhật.', s: 'Thứ Hai, 8 giờ sáng, khách gửi feedback 14 gạch đầu dòng.', c: 'Lịch làm việc thứ Hai' },
      { t: 'Tuyệt vời, uống nào!', s: 'Dành cho khoảnh khắc file in ra đúng màu ngay lần đầu tiên.', c: 'Ly cà phê mừng duyệt bản' },
      { t: 'Trùng sinh chắc luôn.', s: 'Mở lại file cũ năm 2019 và thấy mọi thứ vẫn nằm đúng lưới.', c: 'File cũ mở lại' },
      { t: 'Đã làm gì đâu, đã chạm vào đâu.', s: 'Nhưng không hiểu sao cả artboard lại lệch 0,5 pt.', c: 'Lệch nửa điểm' },
      { t: 'Đậm đà, sánh kẹo, hậu vị không chua.', s: 'Lời review của khách về bảng màu nâu cà phê vừa chốt cho thương hiệu.', c: 'Bảng màu nâu cà phê' }
    ] },

    { id: 'easter', name: '♥', weight: 3, items: [
      { t: 'Một chiếc link đầy nắng', s: 'Có những người đi qua đời mình như một đường link sunny: bấm vào là thấy ấm, và lưu mãi trong mục yêu thích.', c: 'Nắng sớm bên cửa sổ' },
      { t: 'Lăn Lăn, cứ lăn về phía trước', s: 'Gửi Thương Trần: mong mọi con đường bạn lăn qua đều bằng phẳng và đầy tiếng cười.', c: 'Một chiếc bánh xe nhỏ' },
      { t: 'Mộc Miên, tháng ba hoa gạo đỏ', s: 'Hoa Gạo nở đỏ một góc trời tháng ba, rực rỡ rồi lặng lẽ, như một kỷ niệm đẹp.', c: 'Cây gạo đầu làng tháng ba' },
      { t: 'Quỳnh, hoa nở lúc nửa đêm', s: 'Có những điều đẹp nhất chỉ nở một lần, lặng lẽ trong đêm, và thơm mãi trong trí nhớ.', c: 'Đoá quỳnh nở đêm' }
    ] }
  ];

  var last = null;
  function pick(rand) {
    rand = rand || Math.random;
    var total = 0, i, r, g, item;
    for (i = 0; i < GROUPS.length; i++) total += GROUPS[i].weight;
    for (var tries = 0; tries < 5; tries++) {
      r = rand() * total;
      for (i = 0; i < GROUPS.length; i++) { r -= GROUPS[i].weight; if (r < 0) break; }
      g = GROUPS[Math.min(i, GROUPS.length - 1)];
      item = g.items[Math.floor(rand() * g.items.length)];
      if (item !== last) break;
    }
    last = item;
    return { group: g.id, groupName: g.name, title: item.t, sapo: item.s, caption: item.c };
  }

  root.ChuMau = { GROUPS: GROUPS, pick: pick };
}(window));
