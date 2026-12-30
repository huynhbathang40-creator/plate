// Chart colours from the Mocha palette (docs/ux/visual-system.md). Several series also get patterns, never colour alone.
const TEXT = '#311B11';
const MUTED = '#6F5648';
const LINE = '#E8D5CB';
const axis = {
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: { color: MUTED, fontSize: 13 },
  splitLine: { lineStyle: { color: LINE } },
  nameTextStyle: { color: MUTED, fontSize: 13 },
};

export const chartTheme: Record<string, unknown> = {
  color: ['#A47864', '#311B11', '#C9A591', '#6F5648', '#DDBFAF', '#8D6553', '#B98F7B', '#4A2C1E'],
  backgroundColor: 'transparent',
  textStyle: { fontFamily: "'Be Vietnam Pro', system-ui, sans-serif", color: TEXT },
  categoryAxis: { ...axis, splitLine: { show: false }, axisLine: { show: true, lineStyle: { color: LINE } }, axisLabel: { color: TEXT, fontSize: 13 } },
  valueAxis: axis,
  legend: { textStyle: { color: TEXT, fontSize: 13 } },
  tooltip: { backgroundColor: '#FFFFFF', borderColor: LINE, textStyle: { color: TEXT, fontSize: 14 } },
  line: { lineStyle: { width: 2 }, symbol: 'circle' },
  bar: { label: { color: TEXT, fontSize: 13 } },
  dataZoom: { borderColor: LINE, fillerColor: 'rgba(164,120,100,.2)', handleStyle: { color: '#A47864' }, textStyle: { color: MUTED }, moveHandleStyle: { color: '#C9A591' }, dataBackground: { lineStyle: { color: LINE }, areaStyle: { color: LINE } }, selectedDataBackground: { lineStyle: { color: '#A47864' }, areaStyle: { color: '#DDBFAF' } } },
};
