"""Assemble review views and verify final renders/metadata using bundled Python."""
import hashlib
import json
from pathlib import Path

import numpy as np
import OpenImageIO as oiio

PACKAGE = Path(__file__).resolve().parents[1]
REPO = PACKAGE.parent
RENDERS = PACKAGE / "renders"
VIEWS = ("front", "top", "side", "three-quarter")
DETAILS = ("mitochondria-close-up", "mitochondrion-extracted")


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def validate_metadata():
    specimens = load_json(PACKAGE / "metadata/specimens.json")["specimens"]
    anatomy = load_json(PACKAGE / "metadata/anatomy.json")["anatomy_by_id"]
    records = load_json(PACKAGE / "metadata/instances.json")["instances"]
    by_id = {entry["instance_id"]: entry for entry in records}
    assert len(specimens) == 1 and specimens[0]["id"] == "animal-cell"
    specimen = specimens[0]
    assert set(specimen["instance_ids"]) == set(by_id) and len(by_id) == len(records) == 15
    assert {entry["anatomy_type_id"] for entry in records} == set(anatomy)
    assert len([entry for entry in records if entry["anatomy_type_id"] == "mitochondrion"]) == 4
    assert len([entry for entry in records if entry["selectable"]]) == 14
    assert len([entry for entry in records if entry["extractable"]]) == 9
    for entry in records:
        assert entry["specimen_id"] == specimen["id"]
        assert all(ref in by_id for ref in entry["related_instance_ids"])
        assert all(by_id[child]["parent_instance_id"] == entry["instance_id"]
                   for child in entry["associated_child_instances"])
    for entry in anatomy.values():
        assert all(ref in anatomy for ref in entry["related_anatomy_type_ids"])
        assert all((REPO / ref["path"]).is_file() for ref in entry["source_references"])
    for asset in specimen["assets"].values():
        assert (PACKAGE / asset).is_file()
    assert (PACKAGE / "LICENSE").read_bytes() == (REPO / "LICENSE").read_bytes()
    return {"specimens": len(specimens), "anatomy_types": len(anatomy),
            "instances": len(records), "selectable": 14, "extractable": 9,
            "resolved_ids_and_references": True, "original_mit_license_exact_match": True}


def read_image(name):
    path = RENDERS / (name + ".png")
    image = oiio.ImageBuf(str(path))
    assert image.read(), image.geterror()
    assert (image.spec().width, image.spec().height) == (1600, 1200)
    pixels = image.get_pixels(oiio.FLOAT)[:, :, :3]
    assert float(pixels.std()) > .02, name
    return image, pixels, {"file": path.relative_to(PACKAGE).as_posix(),
                           "width": 1600, "height": 1200,
                           "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    # A thresholded silhouette is a framing/coverage check. The visual review
    # remains the assessment of anatomy readability and material appearance.
    image_records = []
    silhouette_metrics = {}
    tile_w, tile_h, gutter = 630, 472, 12
    sheet = oiio.ImageBuf(oiio.ImageSpec(tile_w * 2 + gutter, tile_h * 4 + gutter * 3,
                                       3, oiio.FLOAT))
    oiio.ImageBufAlgo.fill(sheet, (.043, .055, .07))
    for row, view in enumerate(VIEWS):
        masks = []
        for col, phase in enumerate(["before", "after"]):
            image, pixels, evidence = read_image(f"{phase}-{view}")
            image_records.append(evidence)
            mask = np.max(np.abs(pixels - pixels[0, 0]), axis=2) > .074
            masks.append(mask)
            roi = oiio.ROI(0, tile_w, 0, tile_h, 0, 1, 0, image.nchannels)
            scaled = oiio.ImageBufAlgo.resize(image, roi=roi)
            oiio.ImageBufAlgo.paste(sheet, col * (tile_w + gutter), row * (tile_h + gutter),
                                    0, 0, scaled)
        intersection = np.count_nonzero(masks[0] & masks[1])
        union = np.count_nonzero(masks[0] | masks[1])
        silhouette_metrics[view] = float(intersection / union)
    for name in DETAILS:
        _, _, evidence = read_image(name)
        image_records.append(evidence)
    sheet.set_write_format(oiio.UINT8)
    assert sheet.write(str(RENDERS / "comparison.png")), sheet.geterror()
    metadata = validate_metadata()
    path = PACKAGE / "validation.json"
    report = load_json(path)
    assert report["geometry_checks_passed"]
    report["render_validation"] = {
        "decoded_full_resolution_images": len(image_records),
        "images": image_records,
        "comparison_sheet": "renders/comparison.png",
        "comparison_layout": "Original left and hero right. Front, top, side, three-quarter from top to bottom.",
        "approximate_foreground_iou": silhouette_metrics,
        "approximate_foreground_iou_method": "RGB difference from fixed studio background; includes changed surface detail and shading.",
    }
    report["metadata_validation"] = metadata
    report["complete"] = True
    path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("DELIVERY_VALIDATED", len(image_records), silhouette_metrics)


if __name__ == "__main__":
    main()

