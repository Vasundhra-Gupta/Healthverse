# Extract text from plain text file, scanned pdf, scanned image, digital image

def extract_from_text_file(imgPath):
      with open(imgPath, 'r', encoding='utf-8') as f:
            text = f.read()
      return text

def extract_from_pdf():
      pass

def extract_from_image():
      pass

def extract_text(imgPath):
      extension = imgPath.split('.')[-1].lower()

      match extension:
            case 'txt':
                  return extract_from_text_file
            case 'pdf':
                  return extract_from_pdf
            case 'png' :
                  return extract_from_image
            
