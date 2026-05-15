Const wdFormatText = 2
Set word = CreateObject("Word.Application")
word.Visible = False
Set doc = word.Documents.Open("D:\??\??\ai-closet-web\?????.doc", False, True)
doc.SaveAs2 "D:\??\??\ai-closet-web\need_changes_extracted.txt", wdFormatText
doc.Close False
word.Quit
