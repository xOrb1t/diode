// Diode board for Flutter. Copy this file alongside your Dart sources.
// Enable uses-material-design: true in pubspec.yaml for the control icons.
// Scaffold(body: SafeArea(child: DiodeBoard(source: diodeScreenSource,
//   onAction: (id, action, value) => debugPrint('$id $action $value'))))
//
// The palette and clock digits are adapted from Diode's open tokens.
// MIT License
//
// Copyright (c) 2026 Petouha
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

// Use the SDK's Material entry point so this download works without a pub
// dependency. Apps already on material_ui can use its import instead.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

/// Local interactions are identified by the widget id in the exported JSON.
/// Clock: format (1 = 24-hour). Timer: start, pause, reset or finish
/// (seconds remaining). Breathe: start or pause (seconds per cycle).
/// Level, switch and matrix: change (percent, 0/1 or motif index).
typedef DiodeAction = void Function(String id, String action, int value);

/// An interactive board exported by the Diode editor. No plugin or network
/// access is required. Register Geist in your app to use it for the labels.
///
/// Invalid JSON and unsupported board versions throw [FormatException].
/// Reordering a tile preserves its state. Changing its initial value or kind
/// resets it. Give the board a different [Key] to reset all tiles.
class DiodeBoard extends StatelessWidget {
  DiodeBoard({super.key, required String source, this.onAction}) : _data = _Board.parse(source);

  final DiodeAction? onAction;
  final _Board _data;

  @override
  Widget build(BuildContext context) {
    final colors = _data.colors;
    return ColoredBox(
      color: colors.page,
      child: SingleChildScrollView(
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: DefaultTextStyle(
                style: TextStyle(
                  color: colors.ink,
                  fontFamily: 'Geist',
                  fontSize: 15,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
                child: LayoutBuilder(
                  builder: (context, box) {
                    final gap = _data.gap;
                    final half = (box.maxWidth - gap) / 2;
                    final height = half.clamp(158.0, 190.0);
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Semantics(
                          header: true,
                          child: Text(
                            _data.name,
                            style: const TextStyle(fontSize: 34, letterSpacing: -1, height: 1.15),
                          ),
                        ),
                        const SizedBox(height: 20),
                        Wrap(
                          spacing: gap,
                          runSpacing: gap,
                          children: [
                            for (final item in _data.items)
                              SizedBox(
                                key: ValueKey((item.id, item.kind, item.initial)),
                                width: item.wide ? box.maxWidth : half,
                                height: height,
                                child: Material(
                                  type: MaterialType.card,
                                  color: colors.card,
                                  borderRadius: BorderRadius.circular(_data.radius),
                                  clipBehavior: Clip.antiAlias,
                                  child: _Tile(item, colors, onAction),
                                ),
                              ),
                          ],
                        ),
                      ],
                    );
                  },
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Board {
  _Board(this.name, this.colors, this.gap, this.radius, this.items);

  final String name;
  final _Colors colors;
  final double gap, radius;
  final List<_Item> items;

  factory _Board.parse(String source) {
    final data = jsonDecode(source);
    if (data is! Map || data['version'] != 1 || !const ['light', 'dark'].contains(data['mode'])) {
      throw const FormatException('Unsupported Diode board');
    }
    final accent = data['accent'];
    final items = data['widgets'];
    if (accent is! String ||
        !RegExp(r'^#[a-fA-F0-9]{6}$').hasMatch(accent) ||
        items is! List ||
        items.length > 12) {
      throw const FormatException('Invalid palette or widget list');
    }
    final ids = <String>{};
    final tiles = <_Item>[];
    for (final raw in items) {
      if (raw is! Map ||
          raw['id'] is! String ||
          !RegExp(r'^[a-zA-Z0-9_-]{1,32}$').hasMatch(raw['id']) ||
          !ids.add(raw['id'])) {
        throw const FormatException('Invalid or duplicate widget id');
      }
      final kind = raw['kind'];
      final (min, max) = switch (kind) {
        'clock' || 'switch' => (0, 1),
        'timer' => (1, 60),
        'breathe' => (4, 12),
        'level' => (0, 100),
        'matrix' => (0, 3),
        _ => throw const FormatException('Unknown widget kind'),
      };
      tiles.add(
        _Item(
          raw['id'],
          kind,
          _text(raw['label']),
          _number(raw['span'], 1, 2) == 2,
          _number(raw['value'], min, max),
        ),
      );
    }
    return _Board(
      _text(data['name']),
      _Colors(data['mode'] == 'dark', Color(0xff000000 | int.parse(accent.substring(1), radix: 16))),
      _number(data['gap'], 4, 20).toDouble(),
      _number(data['radius'], 0, 40).toDouble(),
      tiles,
    );
  }

  static int _number(Object? value, int min, int max) {
    if (value is int && value >= min && value <= max) return value;
    throw FormatException('Expected an integer between $min and $max');
  }

  static String _text(Object? value) {
    if (value is String &&
        value.trim().isNotEmpty &&
        value.runes.length <= 24 &&
        !RegExp(r'[\u0000-\u001f\u007f\ud800-\udfff]', unicode: true).hasMatch(value)) {
      return value;
    }
    throw const FormatException('Expected 1 to 24 characters');
  }
}

class _Item {
  const _Item(this.id, this.kind, this.label, this.wide, this.initial);
  final String id, kind, label;
  final bool wide;
  final int initial;
}

class _Colors {
  _Colors(bool dark, this.accent)
    : page = dark ? const Color(0xff000000) : const Color(0xfff0f0f0),
      card = dark ? const Color(0xff1c1c1c) : const Color(0xfffcfcfc),
      control = dark ? const Color(0xff303030) : const Color(0xffe0e0e0),
      ink = dark ? const Color(0xfff0f0f0) : const Color(0xff1b1b1b),
      muted = dark ? const Color(0xffa3a3a3) : const Color(0xff5f5f5f);

  final Color page, card, control, ink, muted, accent;
  Color get onAccent => accent.computeLuminance() > 0.179 ? Colors.black : Colors.white;
}

String _pair(int n) => n.toString().padLeft(2, '0');

class _Tile extends StatefulWidget {
  const _Tile(this.item, this.colors, this.onAction);
  final _Item item;
  final _Colors colors;
  final DiodeAction? onAction;

  @override
  State<_Tile> createState() => _TileState();
}

class _TileState extends State<_Tile> with SingleTickerProviderStateMixin {
  _Item get item => widget.item;
  _Colors get colors => widget.colors;
  late int value = item.initial;
  bool running = false;
  bool reduced = false;
  bool inhaling = true;
  bool startedBreathing = false;
  Timer? pulse;
  final elapsed = Stopwatch();
  late final motion = AnimationController(vsync: this);

  @override
  void initState() {
    super.initState();
    if (item.kind == 'clock') {
      pulse = Timer.periodic(const Duration(seconds: 1), (_) {
        final minute = DateTime.now().millisecondsSinceEpoch ~/ 60000;
        if (!item.wide || minute != _lastMinute) setState(() => _lastMinute = minute);
      });
    } else if (item.kind == 'breathe') {
      motion.addListener(() {
        final next = motion.value < .5;
        if (inhaling != next) setState(() => inhaling = next);
      });
    }
  }

  int _lastMinute = DateTime.now().millisecondsSinceEpoch ~/ 60000;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    reduced = MediaQuery.disableAnimationsOf(context);
    _syncMotion();
  }

  @override
  void didUpdateWidget(_Tile oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.item.wide != item.wide) _syncMotion();
  }

  void _syncMotion() {
    if (item.kind != 'clock' && item.kind != 'breathe') return;
    final clock = item.kind == 'clock';
    if (clock ? item.wide && !reduced : running) {
      if (!motion.isAnimating) {
        if (clock) motion.value = (DateTime.now().millisecondsSinceEpoch % 60000) / 60000;
        motion.repeat(period: Duration(seconds: clock ? 60 : value));
      }
    } else {
      motion.stop();
    }
  }

  @override
  void dispose() {
    pulse?.cancel();
    if (item.kind == 'clock' || item.kind == 'breathe') motion.dispose();
    super.dispose();
  }

  void _emit(String action, int n) => widget.onAction?.call(item.id, action, n);

  void _set(int n) {
    if (value == n) return;
    setState(() => value = n);
    _emit(item.kind == 'clock' ? 'format' : 'change', value);
  }

  int get _seconds => math.max(0, item.initial * 60 - elapsed.elapsed.inSeconds);

  void _timer(String action) {
    pulse?.cancel();
    elapsed.stop();
    if (action == 'pause' && _seconds == 0) action = 'finish';
    if (action == 'reset' || (action == 'start' && _seconds == 0)) elapsed.reset();
    if (action == 'start') {
      elapsed.start();
      _scheduleTick();
    }
    setState(() => running = elapsed.isRunning);
    _emit(action, _seconds);
  }

  // Display the monotonic stopwatch even after the host suspended the app.
  void _scheduleTick() {
    final delay = 1000 - elapsed.elapsedMilliseconds % 1000;
    pulse = Timer(Duration(milliseconds: delay), () {
      if (_seconds == 0) {
        _timer('finish');
      } else {
        setState(() {});
        _scheduleTick();
      }
    });
  }

  void _toggleBreath() {
    setState(() {
      startedBreathing = true;
      running = !running;
    });
    _syncMotion();
    _emit(running ? 'start' : 'pause', value);
  }

  @override
  Widget build(BuildContext context) {
    final content = switch (item.kind) {
      'clock' => _clock(),
      'timer' => Padding(padding: _padding, child: _countdown()),
      'breathe' => _breath(),
      'matrix' => _matrix(),
      'level' => Padding(padding: _padding, child: _level()),
      _ => _switch(),
    };
    return DefaultTextStyle(
      style: TextStyle(
        color: colors.ink,
        fontFamily: 'Geist',
        fontSize: 15,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
      child: content,
    );
  }

  EdgeInsets get _padding => EdgeInsets.fromLTRB(item.wide ? 21 : 15, 3, item.wide ? 18 : 15, 12);

  Widget _tap(String state, VoidCallback tap, Widget child, {bool? toggled}) {
    return Semantics(
      button: toggled == null,
      onTapHint: switch (item.kind) {
        'clock' => value == 1 ? 'Use 12-hour time' : 'Use 24-hour time',
        'matrix' => 'Next drawing',
        'breathe' => running ? 'Pause breathing' : 'Start breathing',
        _ => null,
      },
      label: item.label,
      value: state,
      toggled: toggled,
      onTap: tap,
      excludeSemantics: true,
      child: InkWell(
        onTap: tap,
        focusColor: colors.control,
        child: Padding(padding: _padding, child: child),
      ),
    );
  }

  Widget _header([Widget? end]) => SizedBox(
    height: 48,
    child: Row(
      children: [
        Expanded(
          child: Text(
            item.label,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(height: 1.1, fontSize: 16, letterSpacing: -.3),
          ),
        ),
        if (end != null) end,
      ],
    ),
  );

  Widget _fitted(String text, double size, {Color? color}) => FittedBox(
    fit: BoxFit.scaleDown,
    child: Text(
      text,
      style: TextStyle(color: color ?? colors.ink, fontSize: size, height: 1.06, letterSpacing: -size * .025),
    ),
  );

  Widget _clock() {
    final now = DateTime.now();
    final twelve = value == 0;
    final hour = twelve ? (now.hour + 11) % 12 + 1 : now.hour;
    final stamp = '${_pair(hour)}:${_pair(now.minute)}';
    final suffix = twelve ? (now.hour < 12 ? ' AM' : ' PM') : '';
    final date = MaterialLocalizations.of(context).formatMediumDate(now);
    return _tap(
      '$stamp$suffix, $date',
      () => _set(1 - value),
      Row(
        children: [
          Expanded(
            flex: 11,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _header(),
                Expanded(
                  child: Center(
                    child: AspectRatio(
                      aspectRatio: 25 / 7,
                      child: CustomPaint(
                        painter: _Art((canvas, size) {
                          _digits(canvas, size, stamp, colors.ink);
                        }),
                      ),
                    ),
                  ),
                ),
                SizedBox(height: 32, child: _fitted('$date$suffix', 14, color: colors.muted)),
                if (!item.wide)
                  CustomPaint(
                    size: const Size(double.infinity, 14),
                    painter: _Art((canvas, size) {
                      final brush = Paint()..color = colors.muted;
                      for (int i = 0; i <= 30; i++) {
                        canvas.drawCircle(Offset(size.width * i / 30, 5), .85, brush);
                      }
                      canvas.drawCircle(
                        Offset(3 + (size.width - 6) * now.second / 59, 5),
                        3.2,
                        brush..color = colors.accent,
                      );
                    }),
                  ),
              ],
            ),
          ),
          if (item.wide)
            Expanded(
              flex: 10,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  RepaintBoundary(
                    child: CustomPaint(painter: _Art((canvas, size) => _planet(canvas, size, colors))),
                  ),
                  _movingArt(_satellite),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _movingArt(void Function(Canvas, Size, double, _Colors) paint) {
    return RepaintBoundary(
      child: CustomPaint(
        size: Size.infinite,
        painter: _Art(
          (canvas, size) => paint(canvas, size, reduced ? .1 : motion.value, colors),
          repaint: reduced ? null : motion,
        ),
      ),
    );
  }

  // A wide tile keeps the readout next to the control instead of stretching it.
  Widget _wide(Widget figure, Widget control, {Widget? footer, Widget? corner}) {
    return Row(
      children: [
        Expanded(
          flex: 9,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _header(corner),
              Expanded(
                child: Align(alignment: Alignment.centerLeft, child: figure),
              ),
              if (footer != null) SizedBox(height: 48, child: footer),
            ],
          ),
        ),
        const SizedBox(width: 8),
        Expanded(flex: 11, child: Center(child: control)),
      ],
    );
  }

  Widget _countdown() {
    final seconds = _seconds;
    final stamp = '${_pair(seconds ~/ 60)}:${_pair(seconds % 60)}';
    final reset = IconButton(
      tooltip: 'Reset ${item.label}',
      color: colors.muted,
      onPressed: () => _timer('reset'),
      icon: const Icon(Icons.refresh_rounded, size: 21),
    );
    final button = IconButton.filled(
      tooltip: '${running ? "Pause" : "Start"} ${item.label}',
      style: IconButton.styleFrom(
        backgroundColor: colors.accent,
        foregroundColor: colors.onAccent,
        iconSize: item.wide ? 34 : 24,
        minimumSize: Size.square(item.wide ? 68 : 40),
      ),
      onPressed: () => _timer(running ? 'pause' : 'start'),
      icon: Icon(running ? Icons.pause_rounded : Icons.play_arrow_rounded),
    );
    final dial = AspectRatio(
      aspectRatio: 1,
      child: CustomPaint(
        painter: _Art((canvas, size) => _dial(canvas, size, seconds / (item.initial * 60), colors)),
        child: item.wide
            ? Center(child: button)
            : FractionallySizedBox(
                widthFactor: .72,
                heightFactor: .74,
                child: Column(
                  children: [
                    Expanded(child: _fitted(stamp, 24)),
                    button,
                  ],
                ),
              ),
      ),
    );
    if (item.wide) return _wide(_fitted(stamp, 47), dial, footer: reset);
    return Column(
      children: [
        _header(reset),
        Expanded(child: Center(child: dial)),
      ],
    );
  }

  Widget _breath() {
    final status = running
        ? (inhaling ? 'Inhale' : 'Exhale')
        : startedBreathing
        ? 'Paused'
        : 'Ready';
    final cycle = '${value}s cycle';
    final icon = Icon(running ? Icons.pause_rounded : Icons.play_arrow_rounded, size: 24, color: colors.ink);
    final flower = _movingArt(_bloom);
    return _tap(
      '$status, $cycle',
      _toggleBreath,
      toggled: running,
      item.wide
          ? _wide(
              _fitted(status, 40),
              flower,
              corner: icon,
              footer: _fitted(cycle, 14, color: colors.muted),
            )
          : Column(
              children: [
                _header(icon),
                Expanded(child: flower),
                SizedBox(
                  height: 21,
                  child: _fitted(status == 'Ready' ? cycle : status, 14, color: colors.muted),
                ),
              ],
            ),
    );
  }

  Widget _matrix() {
    const names = ['Flower', 'Heart', 'Bolt', 'Star'];
    final current = value;
    final artwork = AnimatedSwitcher(
      duration: Duration(milliseconds: reduced ? 0 : 280),
      switchInCurve: Curves.easeOutCubic,
      transitionBuilder: (child, t) => FadeTransition(
        opacity: t,
        child: ScaleTransition(scale: Tween(begin: .76, end: 1.0).animate(t), child: child),
      ),
      child: CustomPaint(
        key: ValueKey(current),
        size: Size.infinite,
        painter: _Art((canvas, size) => _pattern(canvas, size, current, colors)),
      ),
    );
    final pips = Row(
      children: [
        for (int i = 0; i < names.length; i++)
          Container(
            margin: const EdgeInsets.only(right: 6),
            width: 7,
            height: 7,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: i == current ? colors.accent : colors.muted,
            ),
          ),
      ],
    );
    return _tap(
      names[current],
      () => _set((value + 1) % names.length),
      item.wide
          ? _wide(_fitted(names[current], 40), artwork, footer: pips)
          : Column(
              children: [
                _header(Icon(Icons.swap_horiz_rounded, color: colors.muted, size: 21)),
                Expanded(child: artwork),
              ],
            ),
    );
  }

  Widget _switch() {
    final on = value == 1;
    final caption = on ? 'On' : 'Off';
    final duration = Duration(milliseconds: reduced ? 0 : 220);
    final rocker = AspectRatio(
      aspectRatio: 2.08,
      child: DecoratedBox(
        decoration: BoxDecoration(color: colors.control, borderRadius: BorderRadius.circular(80)),
        child: LayoutBuilder(
          builder: (context, box) {
            final radius = box.maxHeight * .42;
            return Stack(
              children: [
                CustomPaint(
                  size: Size.infinite,
                  painter: _Art((canvas, size) {
                    final brush = Paint()..color = colors.muted;
                    for (final side in [.24, .76]) {
                      for (int i = 0; i < 12; i++) {
                        final position =
                            Offset(side * size.width, size.height / 2) +
                            Offset(i % 4 - 1.5, i ~/ 4 - 1.0) * (radius * .25);
                        canvas.drawCircle(position, radius * .067, brush);
                      }
                    }
                  }),
                ),
                Padding(
                  padding: EdgeInsets.all(box.maxHeight * .08),
                  child: AnimatedAlign(
                    duration: duration,
                    curve: Curves.easeOutCubic,
                    alignment: on ? Alignment.centerRight : Alignment.centerLeft,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: on ? colors.accent : colors.ink,
                      ),
                      child: SizedBox.square(
                        dimension: radius * 2,
                        child: Icon(
                          Icons.power_settings_new_rounded,
                          color: on ? colors.onAccent : colors.card,
                          size: radius,
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
    return _tap(
      caption,
      () => _set(1 - value),
      toggled: on,
      item.wide
          ? _wide(_fitted(caption, 50), rocker)
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _header(),
                Expanded(flex: 2, child: _fitted(caption, 32)),
                Expanded(flex: 4, child: Center(child: rocker)),
              ],
            ),
    );
  }

  Widget _level() {
    final control = Semantics(
      label: item.label,
      child: SliderTheme(
        data: SliderTheme.of(context).copyWith(
          trackShape: _WaveTrack(colors),
          thumbColor: colors.accent,
          thumbShape: SliderComponentShape.noThumb,
          overlayColor: colors.accent.withAlpha(40),
          trackHeight: item.wide ? 104 : 50,
        ),
        child: Slider(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          value: value.toDouble(),
          max: 100,
          onChanged: (v) => _set(v.round()),
          semanticFormatterCallback: (v) => '${v.round()}%',
        ),
      ),
    );
    if (item.wide) return _wide(_fitted('$value%', 54), control);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _header(),
        Expanded(child: _fitted('$value%', 36)),
        SizedBox(height: 56, child: control),
      ],
    );
  }
}

// A rectangular track allows the cursor to reach both ends of a tall waveform.
class _WaveTrack extends RectangularSliderTrackShape {
  const _WaveTrack(this.colors);
  final _Colors colors;

  @override
  void paint(
    PaintingContext context,
    Offset offset, {
    required RenderBox parentBox,
    required SliderThemeData sliderTheme,
    required Animation<double> enableAnimation,
    required TextDirection textDirection,
    required Offset thumbCenter,
    Offset? secondaryOffset,
    bool isDiscrete = false,
    bool isEnabled = false,
  }) {
    final track = getPreferredRect(parentBox: parentBox, sliderTheme: sliderTheme, offset: offset);
    if (track.width <= 0) return;
    final bars = track.height > 64 ? 42 : 28;
    final cursor = (bars * (thumbCenter.dx - track.left) / track.width).round();
    final rtl = textDirection == TextDirection.rtl;
    final fraction = (rtl ? bars - cursor : cursor) / bars;
    final paint = Paint()
      ..strokeWidth = track.width / bars * .68
      ..strokeCap = StrokeCap.round;
    for (int i = 0; i <= bars; i++) {
      final x = track.left + track.width * i / bars;
      final d = (i - cursor) / (bars + 1);
      final wave = .14 + .53 * math.pow(math.cos(d * 13), 2) + .25 * math.pow(math.cos(d * 31), 2);
      final amplitude = .08 + math.sin(i * math.pi / bars) * wave * (.4 + fraction / 1.8);
      final h = track.height * .48 * (i == cursor ? 1 : amplitude);
      final lit = rtl ? i > cursor : i < cursor;
      paint.color = i == cursor
          ? colors.accent
          : lit
          ? colors.ink
          : colors.muted;
      context.canvas.drawLine(Offset(x, thumbCenter.dy - h), Offset(x, thumbCenter.dy + h), paint);
    }
  }
}

class _Art extends CustomPainter {
  _Art(this.draw, {super.repaint});
  final void Function(Canvas, Size) draw;

  @override
  void paint(Canvas canvas, Size size) => draw(canvas, size);

  @override
  bool shouldRepaint(_Art oldDelegate) => oldDelegate.draw != draw;
}

void _digits(Canvas canvas, Size size, String text, Color color) {
  // 5×7 row masks from Diode's tokens/dots.json, with a narrow colon.
  const digits = [
    [14, 17, 17, 17, 17, 17, 14],
    [4, 12, 4, 4, 4, 4, 14],
    [14, 17, 1, 2, 4, 8, 31],
    [14, 17, 1, 6, 1, 17, 14],
    [2, 6, 10, 18, 31, 2, 2],
    [31, 16, 30, 1, 1, 17, 14],
    [6, 8, 16, 30, 17, 17, 14],
    [31, 1, 2, 4, 8, 8, 8],
    [14, 17, 17, 14, 17, 17, 14],
    [14, 17, 17, 15, 1, 2, 12],
  ];
  final pitch = size.width / 25;
  final paint = Paint()..color = color;
  var left = 0;
  for (final char in text.split('')) {
    final colon = char == ':';
    final rows = colon ? const [0, 0, 1, 0, 1, 0, 0] : digits[int.parse(char)];
    final width = colon ? 1 : 5;
    for (int y = 0; y < 7; y++) {
      for (int x = 0; x < width; x++) {
        if (rows[y] & (1 << (width - 1 - x)) != 0) {
          canvas.drawCircle(Offset(left + x + .5, y + .5) * pitch, pitch * .4, paint);
        }
      }
    }
    left += width + 1;
  }
}

void _dial(Canvas canvas, Size size, double fraction, _Colors colors) {
  final center = size.center(Offset.zero);
  final radius = size.shortestSide * .48;
  final paint = Paint()..strokeCap = StrokeCap.round;
  for (int i = 0; i < 60; i++) {
    final major = i % 5 == 0;
    final direction = Offset.fromDirection(i * math.pi / 30 - math.pi / 2);
    paint
      ..color = i >= fraction * 60
          ? colors.control
          : major
          ? colors.ink
          : colors.muted
      ..strokeWidth = major ? 2 : 1;
    canvas.drawLine(center + direction * radius, center + direction * (radius - (major ? 7 : 4)), paint);
  }
  canvas.drawCircle(
    center + Offset.fromDirection(fraction * 2 * math.pi - math.pi / 2, radius - 3),
    4,
    paint..color = colors.accent,
  );
}

void _planet(Canvas canvas, Size size, _Colors colors) {
  final radius = size.shortestSide * .35;
  final center = size.center(Offset.zero);
  final paint = Paint();
  canvas.save();
  canvas.translate(center.dx, center.dy);
  canvas.rotate(-.53);
  final orbit = Rect.fromCenter(center: Offset.zero, width: radius * 3.06, height: radius * .9);
  paint
    ..style = PaintingStyle.stroke
    ..color = colors.muted
    ..strokeWidth = radius * .018;
  canvas.drawArc(orbit, math.pi, math.pi, false, paint);
  paint
    ..style = PaintingStyle.fill
    ..color = colors.card;
  canvas.drawCircle(Offset.zero, radius * 1.03, paint);
  paint.color = colors.ink;
  final pitch = radius / 14;
  for (int y = -14; y <= 14; y++) {
    for (int x = -14; x <= 14; x++) {
      final z = 196 - x * x - y * y;
      if (z < 0) continue;
      final lit = math.max(0, (-.32 * x - .75 * y + .58 * math.sqrt(z)) / 14);
      canvas.drawCircle(Offset(x.toDouble(), y.toDouble()) * pitch, pitch * (.086 + .373 * lit), paint);
    }
  }
  paint
    ..style = PaintingStyle.stroke
    ..color = colors.card
    ..strokeWidth = radius * .085;
  canvas.drawArc(orbit, 0, math.pi, false, paint);
  paint
    ..color = colors.ink
    ..strokeWidth = radius * .018;
  canvas.drawArc(orbit, 0, math.pi, false, paint);
  canvas.restore();
}

// Keep the halftone hemisphere static while the seconds hand orbits it.
void _satellite(Canvas canvas, Size size, double phase, _Colors colors) {
  final center = size.center(Offset.zero);
  final radius = size.shortestSide * .35;
  final paint = Paint();
  canvas.save();
  canvas.translate(center.dx, center.dy);
  canvas.rotate(-.53);
  final t = phase * 2 * math.pi;
  final satellite = Offset(math.cos(t) * 1.53, math.sin(t) * .45) * radius;
  paint
    ..style = PaintingStyle.fill
    ..color = colors.card;
  canvas.drawCircle(satellite, radius * .16, paint);
  canvas.drawCircle(satellite, radius * .13, paint..color = colors.accent);
  canvas.restore();
}

void _bloom(Canvas canvas, Size size, double phase, _Colors colors) {
  final radius = size.shortestSide / 200;
  final center = size.center(Offset.zero);
  final breath = (1 - math.cos(2 * math.pi * phase)) / 2;
  final paint = Paint()
    ..color = colors.ink
    ..strokeWidth = .8
    ..style = PaintingStyle.stroke;
  final petal = Rect.fromCenter(
    center: Offset(0, -(30 + 18 * breath) * radius),
    width: (48 - 16 * breath) * radius,
    height: (98 - 4 * breath) * radius,
  );
  canvas.save();
  canvas.translate(center.dx, center.dy);
  canvas.rotate(breath * .47);
  for (int i = 0; i < 20; i++) {
    canvas.drawOval(petal, paint);
    canvas.rotate(math.pi / 10);
  }
  canvas.drawCircle(
    Offset.zero,
    (9 + 4 * breath) * radius,
    paint
      ..style = PaintingStyle.fill
      ..color = colors.accent,
  );
  canvas.restore();
}

void _pattern(Canvas canvas, Size size, int index, _Colors colors) {
  const motifs = [
    [
      '......ooo......',
      '..oo..ooo..oo..',
      '.oooo.ooo.oooo.',
      '.oooo.ooo.oooo.',
      '..oooo...oooo..',
      '....o.xxx.o....',
      'oooo.xxxxx.oooo',
      'oooo.xxxxx.oooo',
      'oooo.xxxxx.oooo',
      '....o.xxx.o....',
      '..oooo...oooo..',
      '.oooo.ooo.oooo.',
      '.oooo.ooo.oooo.',
      '..oo..ooo..oo..',
      '......ooo......',
    ],
    [
      '...............',
      '..ooo.....ooo..',
      '.oooooo.oooooo.',
      'ooooooooooooooo',
      'oooo..ooo..oooo',
      'ooo.........ooo',
      'ooo..xx.xx..ooo',
      '.ooo.xxxxx.ooo.',
      '.oooo.xxx.oooo.',
      '..oooo.x.oooo..',
      '...oooo.oooo...',
      '....ooooooo....',
      '.....ooooo.....',
      '......ooo......',
      '.......o.......',
    ],
    [
      '.....ooo.......',
      '...ooooo..x....',
      '..ooo....xx.o..',
      '.ooo....xx..oo.',
      '.oo....xxx..oo.',
      'oo....xxx....oo',
      'oo...xxxxxx..oo',
      'oo..xxxxxxx..oo',
      'oo..xxxxxx...oo',
      'oo....xxx....oo',
      '.oo..xxx....oo.',
      '.oo..xx....ooo.',
      '..o.xx....ooo..',
      '....x..ooooo...',
      '.......ooo.....',
    ],
    [
      '......o........',
      '......o.....x..',
      '.....ooo...xxx.',
      '.....ooo..xxxxx',
      '....ooooo..xxx.',
      '..ooooooooo.x..',
      'ooooooooooooo..',
      '..ooooooooo....',
      '....ooooo......',
      '.....ooo....o..',
      '..x..ooo...ooo.',
      '.xxx..o...ooooo',
      'xxxxx.o....ooo.',
      '.xxx........o..',
      '..x............',
    ],
  ];
  final pitch = size.shortestSide / 15;
  final center = size.center(Offset.zero);
  final paint = Paint();
  for (int y = 0; y < 15; y++) {
    for (int x = 0; x < 15; x++) {
      final dot = motifs[index][y][x];
      if (dot == '.') continue;
      paint.color = dot == 'x' ? colors.accent : colors.ink;
      canvas.drawCircle(center + Offset(x - 7.0, y - 7.0) * pitch, pitch * .405, paint);
    }
  }
}
