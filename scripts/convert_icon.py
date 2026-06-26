#!/usr/bin/env python3
"""Convert an IconPark SVG to a colored PNG."""
import sys
import json
import re
import cairosvg

def colorize_svg(svg_str, color):
    """Replace stroke/fill colors in an IconPark SVG."""
    if not color:
        return svg_str
    svg_str = re.sub(r'stroke="(?:black|#333|#000|#000000)"', f'stroke="{color}"', svg_str)
    svg_str = re.sub(r'fill="(?:black|#333|#000|#000000)"', f'fill="{color}"', svg_str)
    return svg_str

def main():
    args = json.loads(sys.argv[1])
    svg_path = args.get("svg_path")
    svg_content = args.get("svg_content")
    output_path = args["output_path"]
    size = args.get("size", 128)
    color = args.get("color")

    if svg_path:
        with open(svg_path, "r") as f:
            svg_str = f.read()
    elif svg_content:
        svg_str = svg_content
    else:
        print(json.dumps({"error": "No SVG input"}))
        sys.exit(1)

    svg_str = colorize_svg(svg_str, color)

    cairosvg.svg2png(
        bytestring=svg_str.encode("utf-8"),
        write_to=output_path,
        output_width=size,
        output_height=size,
    )
    print(json.dumps({"ok": True, "path": output_path}))

if __name__ == "__main__":
    main()
