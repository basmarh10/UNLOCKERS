import asyncio, json, sys, edge_tts
src, out = sys.argv[1], sys.argv[2]
texts = json.load(open(src, encoding='utf-8'))
async def main():
    for key, text in texts.items():
        if key == 'telegram':
            continue
        c = edge_tts.Communicate(text, 'fr-FR-HenriNeural', rate='-6%', pitch='-4Hz')
        await c.save(f'{out}/{key}.mp3')
        print('ok', key)
asyncio.run(main())
