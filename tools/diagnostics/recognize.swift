import Foundation
import Vision
import ImageIO
let url = URL(fileURLWithPath: CommandLine.arguments[1])
let req = VNRecognizeTextRequest()
req.recognitionLanguages = ["zh-Hans","en-US"]
req.recognitionLevel = .accurate
try VNImageRequestHandler(url: url).perform([req])
print((req.results ?? []).compactMap{$0.topCandidates(1).first?.string}.joined(separator:" | "))
