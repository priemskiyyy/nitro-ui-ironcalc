import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { BENCHMARK } from "constants/BENCHMARK";
import { PALETTE } from "constants/PALETTE";
import type { BenchmarkReport } from "types/BenchmarkReport";
import type { Summary } from "types/Summary";
import { formatBytes } from "utils/formatBytes";
import { formatMilliseconds } from "utils/formatMilliseconds";

type BenchmarkReportRowsProps = {
  report: BenchmarkReport;
};

const formatSummary = ({ median, p95 }: Summary) =>
  `${formatMilliseconds(median)} (p95 ${formatMilliseconds(p95)})`;

const BenchmarkReportRows: React.FunctionComponent<
  BenchmarkReportRowsProps
> = ({ report }) => {
  const rows = [
    { label: "Opening it", value: formatSummary(report.opening) },
    { label: "A change", value: formatSummary(report.recalculation) },
    { label: "Exporting it", value: formatSummary(report.exporting) },
    { label: "Exported file", value: formatBytes(report.exportByteCount) },
  ];

  return (
    <View layout={{ gap: 10 }}>
      <Text fontSize={18} fontWeight="bold" color={PALETTE.INK}>
        {`${BENCHMARK.FILE_NAME}, ${formatBytes(report.byteCount)}`}
      </Text>
      <Text fontSize={13} color={PALETTE.MUTED_INK}>
        {`Medians of ${BENCHMARK.OPENS.toString()} opens, ${BENCHMARK.EDITS.toString()} changes and ${BENCHMARK.EXPORTS.toString()} exports, with the 95th percentile`}
      </Text>
      {rows.map(({ label, value }) => (
        <View
          key={label}
          layout={{
            flexDirection: "row",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <Text fontSize={14} color={PALETTE.MUTED_INK}>
            {label}
          </Text>
          <Text fontSize={14} fontWeight="semibold" color={PALETTE.INK}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
};

export default BenchmarkReportRows;
