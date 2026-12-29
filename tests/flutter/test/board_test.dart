import 'dart:convert';

// Match the standalone widget's SDK-only Material import.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../web/boards/diode_board.dart';

const tiles = [
  {'id': 'w1', 'kind': 'clock', 'label': 'Local time', 'span': 2, 'value': 1},
  {'id': 'w2', 'kind': 'timer', 'label': 'Focus', 'span': 1, 'value': 25},
  {'id': 'w3', 'kind': 'breathe', 'label': 'Breathe', 'span': 1, 'value': 8},
  {'id': 'w4', 'kind': 'level', 'label': 'Volume', 'span': 2, 'value': 64},
  {'id': 'w5', 'kind': 'switch', 'label': 'Quiet mode', 'span': 1, 'value': 0},
  {'id': 'w6', 'kind': 'matrix', 'label': 'Matrix', 'span': 1, 'value': 0},
];

String source([Map<String, Object> changes = const {}]) => jsonEncode({
      'version': 1,
      'name': 'Orbit',
      'mode': 'dark',
      'accent': '#D71921',
      'radius': 24,
      'gap': 12,
      'widgets': tiles,
      ...changes,
    });

Future<void> mount(
  WidgetTester tester, {
  Map<String, Object> changes = const {},
  double width = 390,
  double scale = 1,
  bool reduced = false,
  DiodeAction? onAction,
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 1200);
  await tester.pumpWidget(MaterialApp(
    home: Scaffold(
      body: MediaQuery(
        data: MediaQueryData(disableAnimations: reduced, textScaler: TextScaler.linear(scale)),
        child: DiodeBoard(source: source(changes), onAction: onAction),
      ),
    ),
  ));
  await tester.pump(const Duration(milliseconds: 300));
}

void main() {
  testWidgets('all six tiles render and report user actions', (tester) async {
    final events = <String>[];
    await mount(tester, onAction: (id, action, value) => events.add('$id $action $value'));
    for (final label in [
      'Orbit',
      'Local time',
      'Focus',
      'Breathe',
      'Volume',
      'Quiet mode',
      'Matrix',
      '25:00',
      '64%',
      'Off'
    ]) {
      expect(find.text(label), findsOneWidget);
    }
    for (final target in [
      find.text('Local time'),
      find.byTooltip('Start Focus'),
      find.text('Breathe'),
      find.text('Quiet mode'),
      find.text('Matrix'),
    ]) {
      await tester.tap(target);
      await tester.pump();
    }
    expect(events, ['w1 format 0', 'w2 start 1500', 'w3 start 8', 'w5 change 1', 'w6 change 1']);
    expect(find.text('On'), findsOneWidget);
    await tester.drag(find.byType(Slider), const Offset(200, 0));
    await tester.pump();
    expect(events.last, 'w4 change 100');
    expect(find.text('100%'), findsOneWidget);
    await tester.tap(find.byTooltip('Pause Focus'));
    await tester.pump();
    expect(events.last, startsWith('w2 pause '));
    await tester.tap(find.byTooltip('Reset Focus'));
    await tester.pump();
    expect(events.last, 'w2 reset 1500');
    for (final motif in [2, 3, 0]) {
      await tester.tap(find.text('Matrix'));
      await tester.pump(const Duration(milliseconds: 350));
      expect(events.last, 'w6 change $motif');
    }
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('screen reader labels, touch targets and reduced motion', (tester) async {
    final semantics = tester.ensureSemantics();
    await mount(tester, reduced: true);
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await tester.tap(find.text('Breathe'));
    await tester.pump();
    expect(find.text('Inhale'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 4100));
    expect(find.text('Exhale'), findsOneWidget);
    await tester.tap(find.text('Breathe'));
    await tester.pump();
    expect(find.text('Paused'), findsOneWidget);
    semantics.dispose();
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('each tile supports both spans on phones and larger screens', (tester) async {
    for (final span in [1, 2]) {
      final entries = [
        for (final tile in tiles) {...tile, 'span': span, 'label': 'Длинная подпись замера'}
      ];
      for (final width in [320.0, 1200.0]) {
        await mount(tester, changes: {'mode': 'light', 'widgets': entries}, width: width, scale: 2);
        expect(tester.takeException(), isNull);
        expect(find.text('Длинная подпись замера'), findsNWidgets(6));
      }
    }
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('reordering preserves local state and respects row gaps', (tester) async {
    await mount(tester, changes: {
      'widgets': [tiles[4], tiles[0], tiles[2]]
    });
    double y(String name) {
      final card = find.ancestor(of: find.text(name), matching: find.byType(Material)).first;
      return tester.getTopLeft(card).dy;
    }

    expect(y('Quiet mode'), lessThan(y('Local time')));
    expect(y('Local time'), lessThan(y('Breathe')));
    await tester.tap(find.text('Quiet mode'));
    await tester.pump();
    await mount(tester, changes: {
      'widgets': [tiles[0], tiles[4], tiles[2]]
    });
    expect(y('Quiet mode'), y('Breathe'));
    expect(find.text('On'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  test('validates version, palette, ids, ranges and Unicode labels', () {
    for (final changes in <Map<String, Object>>[
      {'version': 2},
      {'mode': 'blue'},
      {'accent': '#bad'},
      {'gap': 1},
      {'radius': 41},
      {
        'widgets': [tiles.first, tiles.first]
      },
      {
        'widgets': [
          {...tiles.first, 'kind': 'other'}
        ]
      },
      {
        'widgets': [
          {...tiles.first, 'span': 3}
        ]
      },
      {
        'widgets': [
          {...tiles[1], 'value': 0}
        ]
      },
      {'name': '   '},
      {'name': 'line\nbreak'},
      {'name': '😃' * 25},
    ]) {
      expect(() => DiodeBoard(source: source(changes)), throwsFormatException, reason: '$changes');
    }
    expect(() => DiodeBoard(source: source({'widgets': [], 'name': '😃' * 24})), returnsNormally);
  });

  // Stopwatch uses real elapsed time. Opt into the one-minute suspension test
  // with flutter test --dart-define=DIODE_FULL_TIMER=true.
  if (const bool.fromEnvironment('DIODE_FULL_TIMER')) {
    testWidgets('a suspended timer catches up once and can restart', (tester) async {
      final events = <String>[];
      await mount(
        tester,
        changes: {
          'widgets': [
            {...tiles[1], 'value': 1}
          ]
        },
        onAction: (id, action, value) => events.add('$action=$value'),
      );
      await tester.tap(find.byTooltip('Start Focus'));
      await tester.pump();
      await tester.runAsync(() => Future<void>.delayed(const Duration(seconds: 61)));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 4));
      expect(find.text('00:00'), findsOneWidget);
      expect(events, ['start=60', 'finish=0']);
      await tester.tap(find.byTooltip('Start Focus'));
      await tester.pump();
      expect(events.last, 'start=60');
      await tester.pumpWidget(const SizedBox());
    }, timeout: const Timeout(Duration(minutes: 2)));
  }
}
