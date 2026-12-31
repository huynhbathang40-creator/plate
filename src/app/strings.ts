// All words on screen, Vietnamese and English side by side (decision D2). `{x}` is replaced by the caller.
import { useStore, createStore } from './store/observable.ts';
import { BA } from './strings-ba.ts';

export type Lang = 'vi' | 'en';

const S = {
  ...BA,
  'app.home': ['Plate, về trang dự án', 'Plate, back to projects'],
  'app.lang': ['VI / EN, đổi sang tiếng Anh', 'VI / EN, switch to Vietnamese'],
  'app.loading': ['Đang mở…', 'Opening…'],
  'nav.main': ['Chính', 'Main'],
  'nav.steps': ['Các bước của dự án', 'Project steps'],
  'nav.projects': ['Dự án', 'Projects'],
  'nav.later': ['Chưa có trong bản này', 'Not in this version yet'],
  'step.question': ['Câu hỏi', 'Question'],
  'step.data': ['Dữ liệu', 'Data'],
  'step.clean': ['Làm sạch', 'Clean'],
  'step.analysis': ['Phân tích', 'Analysis'],
  'step.dashboard': ['Dashboard', 'Dashboard'],
  'step.check': ['Kiểm tra', 'Check'],
  'step.done': ['Hoàn thành', 'Finish'],

  'folder.title': ['Chọn thư mục để lưu dự án', 'Choose a folder for your projects'],
  'folder.body': [
    'Chọn thư mục plate trên MacBook. Mỗi dự án là một thư mục con trong plate/projects, và file của bạn không rời khỏi máy.',
    'Choose the plate folder on your MacBook. Each project becomes a folder inside plate/projects, and your files never leave this computer.',
  ],
  'folder.pick': ['Chọn thư mục', 'Choose folder'],
  'folder.locked': ['Mở lại thư mục {name}', 'Open the {name} folder again'],
  'folder.locked.body': [
    'Chrome cần bạn cho phép lại sau khi khởi động. Các dự án vẫn còn nguyên trong thư mục.',
    'Chrome asks for permission again after a restart. Your projects are still in the folder.',
  ],
  'folder.open': ['Mở thư mục', 'Open folder'],
  'folder.other': ['Chọn thư mục khác', 'Choose another folder'],
  'folder.lost': ['Không tìm thấy thư mục {name}', 'Cannot find the {name} folder'],
  'folder.lost.body': [
    'Thư mục có thể đã được đổi tên, chuyển chỗ, hoặc ổ đĩa chưa được cắm. Hãy chọn lại thư mục.',
    'It may have been renamed or moved, or its drive is not connected. Choose the folder again.',
  ],
  'folder.unsupported': ['Trình duyệt này không lưu được dự án', 'This browser cannot save projects'],
  'folder.unsupported.body': [
    'Trên MacBook, hãy dùng Chrome. Trên iPhone, hãy cập nhật lên iOS 26 trở lên và tắt chế độ duyệt web riêng tư.',
    'On a MacBook, use Chrome. On an iPhone, update to iOS 26 or later and leave private browsing.',
  ],
  'folder.failed': ['Không mở được thư mục. Hãy thử lại.', 'The folder could not be opened. Try again.'],

  'list.create': ['Tạo dự án', 'Create project'],
  'list.question': ['Câu hỏi', 'Question'],
  'list.domain': ['Lĩnh vực', 'Domain'],
  'list.step': ['Đang ở bước', 'Current step'],
  'list.updated': ['Cập nhật', 'Updated'],
  'list.doneOf': ['Xong {i} trên {n} bước', '{i} of {n} steps done'],
  'list.today': ['Hôm nay', 'Today'],
  'list.empty': ['Chưa có dự án nào. Bắt đầu bằng một câu hỏi bạn muốn trả lời.', 'No projects yet. Start with a question you want to answer.'],
  'list.where': ['Mọi dự án nằm trong thư mục {name} trên MacBook này.', 'Every project is in the {name} folder on this MacBook.'],
  'list.device': [
    'Dự án chỉ nằm trên thiết bị này và không tự đồng bộ với máy khác. Xóa dữ liệu trang web sẽ xóa luôn dự án.',
    'Projects are only on this device and do not sync with your other devices. Clearing website data deletes them.',
  ],
  'list.broken': ['Không đọc được file project.json trong thư mục này', 'The project.json file in this folder cannot be read'],

  'q.new': ['Bạn muốn trả lời câu hỏi nào?', 'Which question do you want to answer?'],
  'q.edit': ['Câu hỏi của dự án', 'Project question'],
  'q.question': ['Câu hỏi', 'Question'],
  'q.question.help': ['Ví dụ: Bệnh viện nên xem lại bệnh nào trước?', 'Example: Which condition should hospitals review first?'],
  'q.who': ['Ai sẽ dùng câu trả lời để quyết định?', 'Who will use the answer to decide?'],
  'q.who.help': ['Ví dụ: trưởng phòng chất lượng của bệnh viện', 'Example: a hospital quality manager'],
  'q.domain': ['Lĩnh vực', 'Domain'],
  'q.domain.other': ['Tên lĩnh vực', 'Domain name'],
  'q.slug': ['Tên thư mục', 'Folder name'],
  'q.slug.help': ['Chữ thường không dấu, số và dấu gạch ngang', 'Lowercase letters, numbers and hyphens'],
  'q.required': ['Hãy điền mục này', 'Fill in this field'],
  'q.taken': ['Đã có thư mục tên này. Hãy đặt tên khác.', 'A folder with this name exists. Choose another name.'],
  'q.save': ['Lưu', 'Save'],
  'q.saved': ['Đã lưu', 'Saved'],
  'q.first': [
    'Dự án này chưa có câu hỏi hoặc người ra quyết định, nên chưa thể phân tích.',
    'This project has no question or decision maker yet, so it cannot be analysed.',
  ],
  'domain.healthcare': ['Y tế', 'Healthcare'],
  'domain.finance': ['Tài chính', 'Finance'],
  'domain.other': ['Lĩnh vực khác', 'Other'],

  'data.title': ['Chọn file dữ liệu', 'Choose a data file'],
  'data.limit': ['Nhận CSV, TSV và TXT tối đa {text} MB; Excel (XLSX, XLSM) và JSON tối đa {whole} MB.', 'CSV, TSV and TXT up to {text} MB; Excel (XLSX, XLSM) and JSON up to {whole} MB.'],
  'data.copy': ['Plate giữ một bản sao trong thư mục dự án và không sửa file gốc.', 'Plate keeps a copy in the project folder and never edits the original.'],
  'data.pick': ['Chọn file', 'Choose file'],
  'data.replace': ['Đổi file khác', 'Use another file'],
  'data.replace.ask': ['Đổi file sẽ bỏ các bước làm sạch hiện tại. File cũ vẫn còn trong thư mục.', 'A new file clears the current cleaning steps. The old file stays in the folder.'],
  'data.replace.yes': ['Chọn file mới', 'Choose new file'],
  'data.cancel': ['Giữ file này', 'Keep this file'],
  'sheet.title': ['Dùng trang tính nào?', 'Which sheet do you want to use?'],
  'sheet.body': ['{file} có {n} trang tính. Mỗi dự án dùng một trang.', '{file} has {n} sheets. A project uses one of them.'],
  'sheet.cancel': ['Không dùng file này', 'Do not use this file'],
  'data.score': ['Chất lượng {score} trên 100', 'Quality {score} out of 100'],
  'data.meta': ['{file}, {rows} dòng, {cols} cột', '{file}, {rows} rows, {cols} columns'],
  'data.found': ['Cần xem lại', 'Needs attention'],
  'data.none': ['Không tìm thấy lỗi nào trong file này.', 'No problems were found in this file.'],
  'data.problem': ['Vấn đề', 'Problem'],
  'data.count': ['Số lượng', 'Count'],
  'data.columns': ['Cột', 'Columns'],
  'data.more': ['và {n} cột khác', 'and {n} more'],
  'data.clean': ['Làm sạch', 'Clean this file'],
  'issue.missing_values': ['Ô trống', 'Empty cells'],
  'issue.duplicate_rows': ['Dòng trùng lặp', 'Duplicate rows'],
  'issue.wrong_or_mixed_types': ['Giá trị sai kiểu', 'Values of the wrong type'],
  'issue.outliers': ['Giá trị khác thường', 'Unusual values'],
  'issue.inconsistent_categories': ['Tên nhóm viết không thống nhất', 'Category names written differently'],
  'issue.structure': ['Cấu trúc bảng', 'Table structure'],

  'busy.open': ['Đang mở dự án…', 'Opening project…'],
  'busy.read': ['Đang đọc file…', 'Reading file…'],
  'busy.clean': ['Đang làm sạch…', 'Cleaning…'],
  'busy.save': ['Đang lưu…', 'Saving…'],

  'err.analysis': ['Không tính được phép so sánh này. Hãy chọn số đo hoặc nhóm khác.', 'This comparison could not be calculated. Choose another measure or group.'],
  'err.type': ['Plate chưa đọc được loại file này. Hãy dùng CSV, TSV, TXT, XLSX, XLSM hoặc JSON.', 'Plate cannot read this type of file. Use CSV, TSV, TXT, XLSX, XLSM or JSON.'],
  'err.old_excel': [
    'File Excel này là định dạng cũ hoặc có mật khẩu. Hãy mở bằng Excel hoặc Numbers, bỏ mật khẩu, rồi lưu lại thành .xlsx.',
    'This Excel file is in an old format or has a password. Open it in Excel or Numbers, remove the password and save it as .xlsx.',
  ],
  'err.json_shape': [
    'File JSON này không phải một danh sách bản ghi, nên không đổi thành bảng được.',
    'This JSON file is not a list of records, so it cannot become a table.',
  ],
  'err.empty': ['File không có dòng dữ liệu nào. Hãy kiểm tra lại file hoặc tải lại từ nguồn.', 'The file has no rows of data. Check it or download it again.'],
  'err.too_large': [
    'File nặng {size} MB, vượt giới hạn {limit} MB. Hãy tách theo năm hoặc bỏ bớt cột rồi thử lại.',
    'The file is {size} MB, over the {limit} MB limit. Split it by year or drop some columns, then try again.',
  ],
  'err.unreadable': ['Không đọc được file này như một bảng. Hãy mở thử bằng Numbers hoặc Excel rồi xuất lại thành CSV.', 'This file cannot be read as a table. Open it in Numbers or Excel and export it as CSV again.'],
  'err.memory': ['File quá nặng so với bộ nhớ trình duyệt. Hãy đóng bớt tab hoặc dùng file nhỏ hơn.', 'The file needs more memory than the browser has. Close some tabs or use a smaller file.'],
  'err.raw_missing': ['Không tìm thấy file gốc trong data/raw của dự án. Hãy chọn lại file.', 'The original file is missing from data/raw. Choose the file again.'],
  'err.clean': ['Việc làm sạch bị dừng. File gốc không thay đổi. Hãy thử lại.', 'Cleaning stopped. The original file has not changed. Try again.'],
  'err.save': ['Không ghi được vào thư mục dự án. Hãy kiểm tra dung lượng ổ đĩa và quyền truy cập, rồi thử lại.', 'The project folder could not be written. Check disk space and permission, then try again.'],
  'err.not_found': ['Không mở được dự án này. Thư mục đã bị chuyển đi hoặc file project.json bị hỏng.', 'This project cannot be opened. Its folder was moved or its project.json is damaged.'],

  'head.missing_values': ['{pct} số dòng không có {column}', '{pct} of rows have no {column}'],
  'head.missing_values.body': ['Plate giữ lại {n} dòng này, chỉ để trống ô thiếu, nên chúng không tính vào trung bình của cột.', 'Plate keeps these {n} rows and leaves the missing cell empty, so they do not count in the column average.'],
  'head.duplicate_rows': ['{n} dòng bị trùng lặp', '{n} duplicate rows'],
  'head.duplicate_rows.body': ['Plate giữ dòng đầu tiên của mỗi nhóm trùng.', 'Plate keeps the first row of each group of duplicates.'],
  'head.wrong_or_mixed_types': ['Cột {column} có {n} giá trị sai kiểu', '{column} has {n} values of the wrong type'],
  'head.wrong_or_mixed_types.body': ['Giá trị không đọc được sẽ để trống và được đếm ở bảng dưới.', 'Values that cannot be read become empty and are counted below.'],
  'head.outliers': ['Cột {column} có {n} giá trị khác thường', '{column} has {n} unusual values'],
  'head.outliers.body': ['Plate chỉ đánh dấu các giá trị này, không xóa.', 'Plate only marks these values. It does not remove them.'],
  'head.inconsistent_categories': ['Cột {column} viết tên nhóm không thống nhất', '{column} writes the same names in different ways'],
  'head.inconsistent_categories.body': ['Plate đổi các tên này thành chữ hoa để gộp đúng nhóm.', 'Plate changes them to capitals so groups match.'],
  'head.structure': ['Cấu trúc bảng cần xem lại', 'The table structure needs a look'],
  'head.structure.body': ['Có tên cột bị trống hoặc bị lặp, nên Plate đã đặt tên tạm.', 'Some column names were empty or repeated, so Plate gave them temporary names.'],
  'head.none': ['Dữ liệu đã sẵn sàng', 'The data is ready'],
  'head.none.body': ['Không tìm thấy lỗi nào cần sửa.', 'Nothing needs to be fixed.'],

  'clean.use': ['Dùng dữ liệu này', 'Use this data'],
  'clean.missing': ['Xem các dòng bị thiếu', 'Show rows with gaps'],
  'clean.rows': ['Xem 20 dòng đầu', 'Show first 20 rows'],
  'clean.hide': ['Ẩn bảng', 'Hide table'],
  'clean.preview': ['{shown} trên {total} dòng', '{shown} of {total} rows'],
  'clean.empty': ['trống', 'empty'],
  'clean.title': ['Đã sửa những gì', 'What was fixed'],
  'clean.step': ['Bước', 'Step'],
  'clean.before': ['Dòng trước', 'Rows before'],
  'clean.after': ['Dòng sau', 'Rows after'],
  'clean.undo': ['Hoàn tác', 'Undo'],
  'clean.redo': ['Đưa lại mọi bước', 'Bring back every step'],
  'clean.nosteps': ['Không có bước nào. Dữ liệu sạch giống hệt file gốc.', 'No steps. The clean data is the same as the original file.'],
  'clean.raw': ['File gốc không thay đổi.', 'The original file has not changed.'],
  'clean.scores': ['Chất lượng từ {a} lên {b} trên 100.', 'Quality went from {a} to {b} out of 100.'],
  'clean.scores.same': ['Chất lượng {b} trên 100.', 'Quality is {b} out of 100.'],
  'clean.saved': ['Đã lưu dữ liệu sạch vào projects/{slug}/data/clean/{file}', 'Clean data saved to projects/{slug}/data/clean/{file}'],
  'clean.saved.device': ['Đã lưu dữ liệu sạch trên thiết bị này', 'Clean data saved on this device'],
  'clean.download': ['Tải file CSV sạch', 'Download clean CSV'],
  'clean.next': ['Phân tích', 'Analyse'],
  'clean.retry': ['Thử lại', 'Try again'],
  'clean.nodata': ['Dự án chưa có dữ liệu.', 'This project has no data yet.'],
  'clean.cells': ['{n} ô đã đổi', '{n} cells changed'],
  'clean.flagged': ['{n} dòng được đánh dấu', '{n} rows marked'],
  'clean.lost': ['{n} giá trị không đọc được, nay để trống', '{n} values could not be read and are now empty'],
  'clean.zeros': ['Giữ dạng chữ để không mất số 0 ở đầu', 'Kept as text so leading zeros are not lost'],

  'op.trim': ['Cắt khoảng trắng thừa: {cols}', 'Trimmed extra spaces: {cols}'],
  'op.nullify_tokens': ['Đổi N/A và ký hiệu tương tự thành ô trống: {cols}', 'Turned N/A and similar marks into empty cells: {cols}'],
  'op.standardize_case': ['Thống nhất chữ hoa: {cols}', 'Made capitals consistent: {cols}'],
  'op.parse_date': ['Đọc {cols} thành ngày ({order})', 'Read {cols} as dates ({order})'],
  'op.cast': ['Đổi {cols} thành {type}', 'Changed {cols} to {type}'],
  'op.dedupe': ['Xóa dòng trùng lặp', 'Removed duplicate rows'],
  'op.flag_outliers': ['Đánh dấu giá trị khác thường: {cols}', 'Marked unusual values: {cols}'],
  'op.cap_outliers': ['Giới hạn giá trị khác thường: {cols}', 'Capped unusual values: {cols}'],
  'op.fill': ['Điền ô trống: {cols}', 'Filled empty cells: {cols}'],
  'op.remove_null_rows': ['Xóa dòng trống: {cols}', 'Removed empty rows: {cols}'],
  'op.rename': ['Đổi tên cột: {cols}', 'Renamed columns: {cols}'],
  'op.remove_columns': ['Bỏ cột: {cols}', 'Removed columns: {cols}'],
  'type.integer': ['số nguyên', 'whole numbers'],
  'type.decimal': ['số thập phân', 'decimal numbers'],
  'type.date': ['ngày', 'dates'],
  'type.text': ['chữ', 'text'],
  'type.boolean': ['đúng hoặc sai', 'true or false'],
  'order.dmy': ['ngày trước, tháng sau', 'day first'],
  'order.mdy': ['tháng trước, ngày sau', 'month first'],
  'order.none': ['năm trước hoặc tên tháng', 'year first or month names'],

  'ask.date': ['Trong cột {column}, ngày hay tháng đứng trước?', 'In {column}, which comes first: day or month?'],
  'ask.date.body': ['File không cho biết, và đọc sai sẽ đưa số liệu vào nhầm tháng.', 'The file does not say, and a wrong guess puts numbers in the wrong month.'],
  'ask.date.dmy': ['Ngày trước', 'Day first'],
  'ask.date.mdy': ['Tháng trước', 'Month first'],
  'ask.reads': ['{example} là {date}', '{example} is {date}'],
  'ask.text': ['Giữ cột này dạng chữ', 'Keep this column as text'],
  'ask.number': ['Các số trong cột {column} được viết thế nào?', 'How are the numbers in {column} written?'],
  'ask.number.en': ['1,234.56 (dấu chấm là phần thập phân)', '1,234.56 (point for decimals)'],
  'ask.number.eu': ['1.234,56 (dấu phẩy là phần thập phân)', '1.234,56 (comma for decimals)'],
  'ask.number.space': ['1 234,56 (dấu cách ngăn hàng nghìn)', '1 234,56 (space for thousands)'],
  'ask.number.apostrophe': ["1'234.56 (dấu nháy ngăn hàng nghìn)", "1'234.56 (apostrophe for thousands)"],
  'ask.next': ['Tiếp tục', 'Continue'],

  'an.needsclean': ['Hãy làm sạch dữ liệu trước', 'Clean the data first'],
  'an.nogroups': ['File này không có cột nào để chia nhóm', 'This file has no column to group by'],
  'an.nogroups.body': ['Cần một cột chữ có từ 2 đến 60 giá trị, ví dụ khu vực hoặc loại sản phẩm.', 'It needs a text column with 2 to 60 different values, such as region or product type.'],
  'an.next': ['Xem dashboard', 'See the dashboard'],
  'an.measure': ['Đo', 'Measure'],
  'an.threshold': ['Ngưỡng', 'Above'],
  'an.by': ['So sánh theo', 'Compare by'],
  'an.focus': ['Chỉ xem', 'Only look at'],
  'an.focus.none': ['Toàn bộ dữ liệu', 'All data'],
  'an.focus.pick': ['Chọn một giá trị', 'Choose a value'],
  'an.opt.count': ['Số dòng', 'Number of rows'],
  'an.opt.sum': ['Tổng {column}', 'Total {column}'],
  'an.opt.avg': ['Trung bình {column}', 'Average {column}'],
  'an.opt.share_above': ['Tỷ lệ dòng có {column} trên ngưỡng', 'Share of rows with {column} above a limit'],
  'an.opt.share_yes': ['Tỷ lệ {column} = Yes', 'Share of {column} = Yes'],
  'an.is.count': ['Số dòng', 'Number of rows'],
  'an.is.sum': ['Tổng {column}', 'Total {column}'],
  'an.is.avg': ['Trung bình {column}', 'Average {column}'],
  'an.is.share_yes': ['Tỷ lệ {column} = Yes', 'Share of {column} = Yes'],
  'an.is.share_above': ['Tỷ lệ có {column} trên {threshold}', 'Share with {column} above {threshold}'],
  'an.chart': ['{measure} theo {by}', '{measure} by {by}'],
  'an.head.level': ['Các nhóm {by} gần như bằng nhau: {measure} là {value}', 'The {by} groups are about equal: {measure} is {value}'],
  'an.head.count': ['{top} có nhiều dòng nhất: {value}', '{top} has the most rows: {value}'],
  'an.head.sum': ['{top} chiếm {value} tổng {column}', '{top} makes up {value} of total {column}'],
  'an.head.avg': ['{top} có {column} trung bình cao nhất: {value}', '{top} has the highest average {column}: {value}'],
  'an.head.share_yes': ['{by} = {top} cao nhất: {value} có {column} = Yes', '{by} = {top} is highest: {value} have {column} = Yes'],
  'an.head.share_above': ['{top} cao nhất: {value} có {column} trên {threshold}', '{top} is highest: {value} have {column} above {threshold}'],
  'an.lead': ['Tính trên {n} dòng. Tổng của mọi nhóm là {total}.', 'Based on {n} rows. All groups together: {total}.'],
  'an.lead.relative': ['Tính trên {n} dòng có số liệu. Mức chung của mọi nhóm là {total}.', 'Based on {n} rows with a value. All groups together: {total}.'],
  'an.lead.all': ['Cùng nhóm này trong toàn bộ dữ liệu là {all}.', 'The same group in all data: {all}.'],
  'an.all': ['Toàn bộ dữ liệu', 'All data'],
  'an.blank': ['(trống)', '(empty)'],
  'an.empty': ['Không có dòng nào khớp với lựa chọn này', 'No rows match this choice'],
  'an.few': ['chỉ {n} dòng, dễ sai lệch', 'only {n} rows, easily skewed'],
  'an.cut': ['Hiển thị {n} trên {total} nhóm.', 'Showing {n} of {total} groups.'],
  'an.why': ['Số liệu cho biết khác nhau ở đâu, chưa cho biết vì sao.', 'The numbers show where groups differ, not why.'],
  'an.trail': ['Con số này từ đâu ra?', 'Where does this number come from?'],
  'an.trail.file': ['File gốc', 'Original file'],
  'an.trail.rows': ['{file}, {rows} dòng', '{file}, {rows} rows'],
  'an.trail.clean': ['{n} bước, còn {rows} dòng', '{n} steps, {rows} rows left'],
  'an.trail.filter': ['Lọc', 'Filter'],
  'an.trail.has': ['có {column}', 'has {column}'],
  'an.trail.formula': ['Công thức', 'Formula'],
  'an.rows': ['{n} dòng', '{n} rows'],
  'an.formula.count': ['Đếm số dòng', 'Count the rows'],
  'an.formula.sum': ['Cộng {column} của {n} dòng', 'Add up {column} over {n} rows'],
  'an.formula.avg': ['Cộng {column} rồi chia cho {n}', 'Add up {column}, then divide by {n}'],
  'an.formula.share_yes': ['Số dòng có {column} = Yes chia cho {n}', 'Rows with {column} = Yes, divided by {n}'],
  'an.formula.share_above': ['Số dòng có {column} trên {threshold} chia cho {n}', 'Rows with {column} above {threshold}, divided by {n}'],
  'an.sql': ['Xem câu lệnh SQL', 'Show the SQL'],
  'an.facts': ['Plate còn nhận thấy', 'Plate also noticed'],

  'dash.answer': ['Câu trả lời', 'The answer'],
  'dash.answer.change': ['Đổi phép so sánh', 'Change this comparison'],
  'dash.edit': ['Chỉnh dashboard', 'Edit dashboard'],
  'dash.done': ['Xong', 'Done'],
  'dash.edit.help': ['Mọi thay đổi được lưu ngay vào dự án.', 'Every change is saved to the project right away.'],
  'dash.kpi.n': ['Con số {n}', 'Number {n}'],
  'dash.add': ['Thêm biểu đồ', 'Add chart'],
  'dash.reset': ['Về bản Plate gợi ý', 'Back to the suggested dashboard'],
  'dash.up': ['Lên', 'Move up'],
  'dash.down': ['Xuống', 'Move down'],
  'dash.remove': ['Bỏ', 'Remove'],
  'dash.noCharts': ['Chưa có biểu đồ nào.', 'No charts yet.'],
} as const satisfies Record<string, readonly [string, string]>;

export type Key = keyof typeof S;

const saved = (): Lang => {
  try {
    return localStorage.getItem('plate.lang') === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
};
const lang = createStore<{ lang: Lang }>({ lang: saved() });
const apply = () => {
  if (typeof document !== 'undefined') document.documentElement.lang = lang.get().lang;
};
apply();

export function toggleLang(): void {
  const next: Lang = lang.get().lang === 'vi' ? 'en' : 'vi';
  lang.set({ lang: next });
  apply();
  try {
    localStorage.setItem('plate.lang', next);
  } catch {
    /* the choice lasts until the tab closes */
  }
}

export function useText() {
  const l = useStore(lang).lang;
  const locale = l === 'vi' ? 'vi-VN' : 'en-US';
  const num = (n: number, digits = 0) =>
    new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  return {
    lang: l,
    t: (key: Key, vars: Record<string, string | number> = {}) =>
      S[key][l === 'vi' ? 0 : 1].replace(/\{(\w+)\}/g, (_, k: string) => {
        const v = vars[k];
        return v === undefined ? '' : typeof v === 'number' ? num(v) : v;
      }),
    num,
    pct: (share: number) => `${num(share * 100, 1)}%`,
    date: (d: Date, utc = false) =>
      new Intl.DateTimeFormat(locale, { dateStyle: 'long', ...(utc ? { timeZone: 'UTC' } : {}) }).format(d),
  };
}
