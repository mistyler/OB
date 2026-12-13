"""Read only bounded TXT entries, never extract archive paths or media."""
import io, sys, zipfile, json
try:
    archive=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read(8_000_001)))
    entries=[x for x in archive.infolist() if x.filename.lower().endswith('.txt') and not x.filename.startswith('__MACOSX')]
    if not entries or len(entries)>20 or sum(x.file_size for x in entries)>1_000_000:
        raise ValueError('ZIP 需包含 TXT 聊天文件，解压后文字总大小不能超过 1 MB。')
    texts=[]
    for entry in sorted(entries,key=lambda x:x.date_time):
        if entry.flag_bits & 1 or entry.file_size/max(1,entry.compress_size)>100:
            raise ValueError('不支持加密或压缩比过高的 ZIP。')
        data=archive.read(entry)
        for encoding in ('utf-8-sig','gb18030','utf-16'):
            try:
                texts.append(data.decode(encoding)); break
            except UnicodeError: pass
        else: raise ValueError('无法识别 TXT 文件编码。')
    print(json.dumps({'text':'\n'.join(texts)},ensure_ascii=False))
except Exception:
    print(json.dumps({'error':'ZIP 解析失败：请上传包含 TXT 的未加密聊天压缩包（解压后不超过 1 MB）。'},ensure_ascii=False))
