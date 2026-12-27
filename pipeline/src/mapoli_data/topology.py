"""Reads the published TopoJSON back for validation."""

import json
from dataclasses import dataclass
from pathlib import Path

from shapely.geometry import MultiPolygon, Point, Polygon
from shapely.geometry.base import BaseGeometry
from shapely.validation import make_valid


@dataclass
class Feature:
    id: str
    label: tuple[float, float] | None
    shape: BaseGeometry | None


class Topology:
    def __init__(self, data: dict):
        self.data = data
        self.transform = data.get("transform")
        self._arcs = [self._decode_arc(arc) for arc in data["arcs"]]

    @classmethod
    def read(cls, path: Path) -> "Topology":
        return cls(json.loads(Path(path).read_text()))

    def _decode_arc(self, arc: list[list[float]]) -> list[tuple[float, float]]:
        if not self.transform:
            return [(float(x), float(y)) for x, y in arc]
        x = y = 0
        points = []
        for dx, dy in arc:
            x += dx
            y += dy
            points.append((x, y))
        return points

    def quantized_vertices(self) -> set[tuple[float, float]]:
        """Every arc vertex, in the file's quantized (integer) coordinates."""
        return {p for arc in self._arcs for p in arc}

    def _position(self, point: tuple[float, float]) -> tuple[float, float]:
        if not self.transform:
            return point
        (sx, sy), (tx, ty) = self.transform["scale"], self.transform["translate"]
        return (point[0] * sx + tx, point[1] * sy + ty)

    def _ring(self, indices: list[int]) -> list[tuple[float, float]]:
        coords: list[tuple[float, float]] = []
        for index in indices:
            arc = self._arcs[index] if index >= 0 else self._arcs[~index][::-1]
            coords.extend(arc[1:] if coords else arc)
        return [self._position(p) for p in coords]

    def _polygon(self, rings: list[list[int]]) -> Polygon:
        shell, *holes = (self._ring(r) for r in rings)
        return Polygon(shell, holes)

    def features(self, layer: str) -> list[Feature]:
        out = []
        for geometry in self.data["objects"][layer]["geometries"]:
            kind = geometry.get("type")
            if kind == "Polygon":
                shape = self._polygon(geometry["arcs"])
            elif kind == "MultiPolygon":
                shape = MultiPolygon([self._polygon(p) for p in geometry["arcs"]])
            else:
                shape = None
            if shape is not None and not shape.is_valid:
                shape = make_valid(shape)
            props = geometry.get("properties") or {}
            label = (props["lx"], props["ly"]) if "lx" in props and "ly" in props else None
            out.append(Feature(geometry.get("id"), label, shape))
        return out

    def layers(self) -> list[str]:
        return sorted(self.data["objects"])


def check_features(
    topology: Topology, name: str, expected: dict[str, set[str]], errors: list[str]
) -> None:
    """Every expected feature is present once, with area and an inside label point."""
    for layer in topology.layers():
        features = topology.features(layer)
        ids = [f.id for f in features]
        seen = set(ids)
        if len(seen) != len(ids):
            errors.append(f"{name}: duplicate feature ids in layer {layer}")
        for missing in sorted(expected.get(layer, set()) - seen):
            errors.append(f"{name}: {missing} is missing from layer {layer}")
        for extra in sorted(seen - expected.get(layer, set())):
            errors.append(f"{name}: unexpected feature {extra} in layer {layer}")
        for feature in features:
            if feature.shape is None or feature.shape.is_empty or feature.shape.area <= 0:
                errors.append(f"{name}: {feature.id} has no area after simplification")
                continue
            if feature.label is None:
                errors.append(f"{name}: {feature.id} has no label point")
            elif not feature.shape.contains(Point(feature.label)):
                errors.append(f"{name}: the label point of {feature.id} is outside it")


def check_shared_vertices(boundaries: Topology, precincts: Topology, errors: list[str]) -> None:
    """Every boundary vertex must also be a precinct vertex (identical shared borders)."""
    if boundaries.transform != precincts.transform:
        errors.append("boundaries.topojson and precincts.topojson use different quantization")
        return
    missing = boundaries.quantized_vertices() - precincts.quantized_vertices()
    if missing:
        errors.append(
            f"{len(missing)} boundary vertices are not precinct vertices, "
            f"e.g. {sorted(missing)[:3]}"
        )
