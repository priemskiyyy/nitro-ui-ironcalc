// Draws the demo's app icon, a sheet's grid with a header row and a cell that just changed, in the demo's colours: a
// 1024-point PNG for iOS, which rounds the corners itself, and a vector for Android's adaptive icon, which masks it.
//
//   swift scripts/make-icon.swift

import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct Cell {
  let column: Int
  let row: Int
  let color: String
}

/// Android's adaptive icon is drawn on 108 by 108 points and shows the middle 72, which is what iOS shows of it.
/// The grid is 45 points across, so its corners stay inside the circle of 66 that every Android launcher's mask keeps.
let canvas = 108.0
let shown = 72.0
let cellSize = 13.0
let gap = 3.0
let corner = 2.75
let background = "2F5D50"
let header = "9DBDB1"
let paper = "FFFFFF"
let flash = "FFE07A"

func cellColor(column: Int, row: Int) -> String {
  if row == 0 {
    return header
  }
  if row == 1 && column == 2 {
    return flash
  }
  return paper
}

let cells = (0..<3).flatMap { row in
  (0..<3).map { column in Cell(column: column, row: row, color: cellColor(column: column, row: row)) }
}
let gridSize = 3 * cellSize + 2 * gap
let gridStart = (canvas - gridSize) / 2

func origin(_ index: Int) -> Double {
  gridStart + Double(index) * (cellSize + gap)
}

func components(_ hex: String) -> [CGFloat] {
  let value = UInt32(hex, radix: 16) ?? 0
  return [16, 8, 0].map { CGFloat((value >> $0) & 0xFF) / 255 } + [1]
}

func color(_ hex: String) -> CGColor {
  CGColor(colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!, components: components(hex))!
}

func drawPNG(at path: String) {
  let size = 1024
  let scale = Double(size) / shown
  let inset = (canvas - shown) / 2
  let context = CGContext(
    data: nil,
    width: size,
    height: size,
    bitsPerComponent: 8,
    bytesPerRow: 0,
    space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
  )!
  context.setFillColor(color(background))
  context.fill(CGRect(x: 0, y: 0, width: size, height: size))
  for cell in cells {
    // Core Graphics counts up from the bottom, so the first row is drawn at the top.
    let rect = CGRect(
      x: (origin(cell.column) - inset) * scale,
      y: Double(size) - (origin(cell.row) - inset + cellSize) * scale,
      width: cellSize * scale,
      height: cellSize * scale
    )
    context.addPath(CGPath(roundedRect: rect, cornerWidth: corner * scale, cornerHeight: corner * scale, transform: nil))
    context.setFillColor(color(cell.color))
    context.fillPath()
  }
  let url = URL(fileURLWithPath: path)
  let destination = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(destination, context.makeImage()!, nil)
  guard CGImageDestinationFinalize(destination) else {
    fatalError("Couldn't write \(path)")
  }
}

func roundedRectPath(x: Double, y: Double) -> String {
  let side = cellSize - 2 * corner
  return "M\(x + corner),\(y)h\(side)a\(corner),\(corner) 0,0 1,\(corner),\(corner)v\(side)"
    + "a\(corner),\(corner) 0,0 1,-\(corner),\(corner)h-\(side)a\(corner),\(corner) 0,0 1,-\(corner),-\(corner)"
    + "v-\(side)a\(corner),\(corner) 0,0 1,\(corner),-\(corner)z"
}

func vector() -> String {
  let paths = cells.map { cell in
    "  <path\n      android:fillColor=\"#\(cell.color)\"\n      android:pathData=\"\(roundedRectPath(x: origin(cell.column), y: origin(cell.row)))\" />"
  }
  return """
    <?xml version="1.0" encoding="utf-8"?>
    <!-- Drawn by scripts/make-icon.swift: change it there. -->
    <vector xmlns:android="http://schemas.android.com/apk/res/android"
        android:width="108dp"
        android:height="108dp"
        android:viewportWidth="108"
        android:viewportHeight="108">
    \(paths.joined(separator: "\n"))
    </vector>

    """
}

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent().path
drawPNG(at: "\(root)/example/ios/NitroUI/Assets.xcassets/AppIcon.appiconset/icon.png")
try! vector().write(
  toFile: "\(root)/example/android/app/src/main/res/drawable/ic_launcher_foreground.xml",
  atomically: true,
  encoding: .utf8
)
