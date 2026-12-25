# ATHENA <-> Blender bridge. Installed by ATHENA into Blender's user "scripts/startup" folder,
# so it loads by itself every time Blender starts (no need to enable it in Preferences).
# Sidebar: 3D Viewport > N panel > ATHENA.  Exports OBJ files into %PUBLIC%\ATHENA\inbox, which ATHENA watches.
bl_info = {
    "name": "ATHENA bridge",
    "author": "ATHENA",
    "version": (1, 0, 0),
    "blender": (2, 93, 0),
    "location": "3D Viewport > Sidebar (N) > ATHENA",
    "description": "Send objects to the ATHENA desktop app",
    "category": "Import-Export",
}

import os
import re
import subprocess
import time

import bpy

_PUBLIC = os.environ.get("PUBLIC", r"C:\Users\Public")
INBOX = os.path.join(_PUBLIC, "ATHENA", "inbox")
PATHFILE = os.path.join(_PUBLIC, "ATHENA", "athena-path.txt")
EXPORTABLE = {"MESH"}


def _safe(name):
    return re.sub(r'[\\/:*?"<>|]+', "_", name).strip() or "object"


def _export_selected_obj(path):
    if hasattr(bpy.ops.wm, "obj_export"):  # Blender 3.2+
        bpy.ops.wm.obj_export(filepath=path, export_selected_objects=True, apply_modifiers=True, export_materials=False)
    else:  # Blender 2.93 - 3.1
        bpy.ops.export_scene.obj(filepath=path, use_selection=True, use_materials=False)


def _collect(context, mode):
    objs = [o for o in context.scene.objects if o.type in EXPORTABLE]
    if mode == "SELECTED":
        return [o for o in objs if o.select_get()]
    if mode == "VISIBLE":
        return [o for o in objs if o.visible_get()]
    return objs


def open_athena():
    try:
        with open(PATHFILE, "r", encoding="utf-8-sig") as f:
            exe = f.read().strip()
    except OSError:
        return False
    if not exe or not os.path.exists(exe):
        return False
    try:
        if hasattr(os, "startfile"):
            os.startfile(exe)
        else:
            subprocess.Popen([exe])
        return True
    except OSError:
        return False


class ATHENA_OT_send(bpy.types.Operator):
    bl_idname = "athena.send"
    bl_label = "Send to ATHENA"
    bl_description = "Export the chosen objects as OBJ files for ATHENA"

    mode: bpy.props.EnumProperty(
        items=[("SELECTED", "Selected", ""), ("VISIBLE", "Visible", ""), ("ALL", "All", "")],
        default="SELECTED",
    )

    def execute(self, context):
        if context.mode != "OBJECT":
            try:
                bpy.ops.object.mode_set(mode="OBJECT")
            except RuntimeError:
                pass
        targets = _collect(context, self.mode)
        if not targets:
            self.report({"WARNING"}, "No mesh objects to send")
            return {"CANCELLED"}
        os.makedirs(INBOX, exist_ok=True)

        view_layer = context.view_layer
        old_active = view_layer.objects.active
        old_selected = [o for o in context.scene.objects if o.select_get()]
        batch = int(time.time()) % 100000000
        sent = 0
        try:
            for i, obj in enumerate(targets):
                state = (obj.hide_get(), obj.hide_viewport, obj.hide_select)
                try:
                    obj.hide_viewport = False
                    obj.hide_select = False
                    obj.hide_set(False)
                    bpy.ops.object.select_all(action="DESELECT")
                    obj.select_set(True)
                    view_layer.objects.active = obj
                    _export_selected_obj(os.path.join(INBOX, "zb%d__%d_%s.obj" % (batch, i, _safe(obj.name))))
                    sent += 1
                except Exception as e:  # keep going with the remaining objects
                    self.report({"WARNING"}, "%s: %s" % (obj.name, e))
                finally:
                    obj.hide_set(state[0])
                    obj.hide_viewport = state[1]
                    obj.hide_select = state[2]
        finally:
            bpy.ops.object.select_all(action="DESELECT")
            for o in old_selected:
                try:
                    o.select_set(True)
                except RuntimeError:
                    pass
            view_layer.objects.active = old_active

        launched = open_athena()
        self.report({"INFO"}, "Sent %d object(s) to ATHENA%s" % (sent, "" if launched else " (open ATHENA once so it can be found)"))
        return {"FINISHED"} if sent else {"CANCELLED"}


class ATHENA_OT_open(bpy.types.Operator):
    bl_idname = "athena.open"
    bl_label = "Open ATHENA"
    bl_description = "Start the ATHENA app"

    def execute(self, context):
        if not open_athena():
            self.report({"WARNING"}, "ATHENA was not found. Start ATHENA once, then try again.")
            return {"CANCELLED"}
        return {"FINISHED"}


class ATHENA_PT_panel(bpy.types.Panel):
    bl_label = "ATHENA"
    bl_idname = "ATHENA_PT_panel"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "ATHENA"

    def draw(self, context):
        col = self.layout.column(align=True)
        col.operator("athena.send", text="Send Selected", icon="EXPORT").mode = "SELECTED"
        col.operator("athena.send", text="Send Visible").mode = "VISIBLE"
        col.operator("athena.send", text="Send All").mode = "ALL"
        self.layout.operator("athena.open", text="Open ATHENA", icon="WINDOW")


_classes = (ATHENA_OT_send, ATHENA_OT_open, ATHENA_PT_panel)


def register():
    for c in _classes:
        try:
            bpy.utils.register_class(c)
        except ValueError:  # already registered
            pass


def unregister():
    for c in reversed(_classes):
        try:
            bpy.utils.unregister_class(c)
        except RuntimeError:
            pass


if __name__ == "__main__":
    register()
