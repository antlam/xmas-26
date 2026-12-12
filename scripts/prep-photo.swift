// Prepares a photo for the public site: turns it the right way up, shrinks it
// to at most 1600 px on its long side, and saves a fresh JPEG with no metadata
// (no GPS location, camera, or date). Works with iPhone HEIC and JPEG.
//
//   swift scripts/prep-photo.swift <input> <output.jpg>
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 3 else {
  FileHandle.standardError.write("usage: swift scripts/prep-photo.swift <input> <output.jpg>\n".data(using: .utf8)!)
  exit(2)
}
let input = URL(fileURLWithPath: args[1])
let output = URL(fileURLWithPath: args[2])

guard let src = CGImageSourceCreateWithURL(input as CFURL, nil) else {
  FileHandle.standardError.write("can't read \(input.path)\n".data(using: .utf8)!)
  exit(1)
}
let opts: [CFString: Any] = [
  kCGImageSourceCreateThumbnailFromImageAlways: true,
  kCGImageSourceCreateThumbnailWithTransform: true, // apply the photo's rotation
  kCGImageSourceThumbnailMaxPixelSize: 1600,
]
guard let image = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else {
  FileHandle.standardError.write("can't decode \(input.path)\n".data(using: .utf8)!)
  exit(1)
}
guard let dest = CGImageDestinationCreateWithURL(output as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else {
  FileHandle.standardError.write("can't write \(output.path)\n".data(using: .utf8)!)
  exit(1)
}
// Only the compression setting: no EXIF, GPS or TIFF dictionaries are copied.
CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: 0.82] as CFDictionary)
guard CGImageDestinationFinalize(dest) else { exit(1) }
print("\(output.path)  \(image.width)x\(image.height)")
