extension Array {
  /// The element at `index`, or nil past the end: IronCalcCore's numbered kinds and alignments, read defensively.
  subscript(safe index: UInt8) -> Element? {
    Int(index) < count ? self[Int(index)] : nil
  }
}
