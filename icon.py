from PIL import Image
from pathlib import Path
icon = Image.open("logo.png")
icon.save("dist/Simple PDF.app/Contents/Resources/SimplePDF.icns",format="ICNS")
icon.resize((192,192)).save("dist/icon.png")







