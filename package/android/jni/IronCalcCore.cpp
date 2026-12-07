// The JNI side of IronCalcCore.kt: each function passes its arguments to ironcalc_core. Text crosses as UTF-8 bytes,
// since JNI's own strings are a modified UTF-8 that mangles emoji, and a block of cells as one NativeCells, so a block
// costs one call however many cells it has. Why something failed goes to the one-element array `failure`.

#include <jni.h>

#include <vector>

#include "ironcalc_core.h"

namespace {

IronCalcWorkbook *workbook(jlong handle) {
  return reinterpret_cast<IronCalcWorkbook *>(handle);
}

std::vector<uint8_t> bytes(JNIEnv *env, jbyteArray array) {
  std::vector<uint8_t> copy(static_cast<size_t>(env->GetArrayLength(array)));
  env->GetByteArrayRegion(array, 0, static_cast<jsize>(copy.size()), reinterpret_cast<jbyte *>(copy.data()));
  return copy;
}

jbyteArray byteArray(JNIEnv *env, const uint8_t *data, size_t length) {
  jbyteArray array = env->NewByteArray(static_cast<jsize>(length));
  if (array == nullptr) {
    return nullptr;
  }
  env->SetByteArrayRegion(array, 0, static_cast<jsize>(length), reinterpret_cast<const jbyte *>(data));
  return array;
}

template <typename Array, typename Element, typename Value>
Array numberArray(JNIEnv *env, Array (JNIEnv::*create)(jsize),
                  void (JNIEnv::*fill)(Array, jsize, jsize, const Element *), const Value *values, size_t count) {
  Array array = (env->*create)(static_cast<jsize>(count));
  if (array == nullptr) {
    return nullptr;
  }
  (env->*fill)(array, 0, static_cast<jsize>(count), reinterpret_cast<const Element *>(values));
  return array;
}

/// Hands `bytes` to Java as an array, and frees them. Null bytes become null.
jbyteArray take(JNIEnv *env, IronCalcBytes bytes) {
  if (bytes.data == nullptr) {
    return nullptr;
  }
  jbyteArray array = byteArray(env, bytes.data, bytes.length);
  ironcalc_bytes_free(bytes);
  return array;
}

void report(JNIEnv *env, jobjectArray failure, IronCalcBytes why) {
  jbyteArray message = take(env, why);
  if (message != nullptr) {
    env->SetObjectArrayElement(failure, 0, message);
  }
}

} // namespace

extern "C" {

JNIEXPORT jlong JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_open(JNIEnv *env, jclass, jbyteArray xlsx,
                                                                          jbyteArray timezone,
                                                                          jobjectArray failure) {
  // Copies rather than critical sections, which would hold up the garbage collector while the workbook opens.
  std::vector<uint8_t> file = bytes(env, xlsx);
  std::vector<uint8_t> zone = bytes(env, timezone);
  IronCalcBytes why = {nullptr, 0};
  IronCalcWorkbook *opened = ironcalc_workbook_open(file.data(), file.size(), zone.data(), zone.size(), &why);
  report(env, failure, why);
  return reinterpret_cast<jlong>(opened);
}

JNIEXPORT void JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_destroy(JNIEnv *, jclass, jlong handle) {
  ironcalc_workbook_destroy(workbook(handle));
}

JNIEXPORT jint JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_sheetCount(JNIEnv *, jclass, jlong handle) {
  return static_cast<jint>(ironcalc_workbook_sheet_count(workbook(handle)));
}

JNIEXPORT jintArray JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_sheet(JNIEnv *env, jclass, jlong handle,
                                                                               jint sheet) {
  IronCalcSheet found;
  if (!ironcalc_workbook_sheet(workbook(handle), static_cast<uint32_t>(sheet), &found)) {
    return nullptr;
  }
  const jint fields[] = {found.row_count, found.column_count, found.frozen_rows, found.frozen_columns,
                         found.is_hidden ? 1 : 0};
  return numberArray(env, &JNIEnv::NewIntArray, &JNIEnv::SetIntArrayRegion, fields, 5);
}

JNIEXPORT jbyteArray JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_sheetName(JNIEnv *env, jclass, jlong handle,
                                                                                    jint sheet) {
  return take(env, ironcalc_workbook_sheet_name(workbook(handle), static_cast<uint32_t>(sheet)));
}

JNIEXPORT jdouble JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_columnWidth(JNIEnv *, jclass, jlong handle,
                                                                                   jint sheet, jint column) {
  return ironcalc_workbook_column_width(workbook(handle), static_cast<uint32_t>(sheet), column);
}

JNIEXPORT jdouble JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_rowHeight(JNIEnv *, jclass, jlong handle,
                                                                                 jint sheet, jint row) {
  return ironcalc_workbook_row_height(workbook(handle), static_cast<uint32_t>(sheet), row);
}

JNIEXPORT jobject JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_cells(JNIEnv *env, jclass, jlong handle,
                                                                             jint sheet, jint firstRow,
                                                                             jint firstColumn, jint rowCount,
                                                                             jint columnCount) {
  jclass type = env->FindClass("com/margelo/nitro/ironcalc/NativeCells");
  jmethodID create = env->GetMethodID(type, "<init>", "([B[I[I[B[I)V");
  IronCalcCells cells = ironcalc_workbook_cells(workbook(handle), static_cast<uint32_t>(sheet), firstRow, firstColumn,
                                                rowCount, columnCount);
  jbyteArray text = byteArray(env, cells.text, cells.text_length);
  jintArray ends = numberArray(env, &JNIEnv::NewIntArray, &JNIEnv::SetIntArrayRegion, cells.text_ends, cells.count);
  jintArray styles = numberArray(env, &JNIEnv::NewIntArray, &JNIEnv::SetIntArrayRegion, cells.styles, cells.count);
  jbyteArray kinds = numberArray(env, &JNIEnv::NewByteArray, &JNIEnv::SetByteArrayRegion, cells.kinds, cells.count);
  jintArray colors = numberArray(env, &JNIEnv::NewIntArray, &JNIEnv::SetIntArrayRegion, cells.colors, cells.count);
  ironcalc_cells_free(cells);
  if (env->ExceptionCheck()) {
    return nullptr;
  }
  return env->NewObject(type, create, text, ends, styles, kinds, colors);
}

JNIEXPORT jobject JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_style(JNIEnv *env, jclass, jlong handle,
                                                                             jint index) {
  IronCalcStyle found;
  if (!ironcalc_workbook_style(workbook(handle), index, &found)) {
    return nullptr;
  }
  jclass type = env->FindClass("com/margelo/nitro/ironcalc/NativeStyle");
  jmethodID create = env->GetMethodID(type, "<init>", "(IIDZZZZZII[I[I)V");
  const uint32_t borderColors[] = {found.top.color, found.right.color, found.bottom.color, found.left.color};
  const jint borderWidths[] = {found.top.width, found.right.width, found.bottom.width, found.left.width};
  jintArray colors = numberArray(env, &JNIEnv::NewIntArray, &JNIEnv::SetIntArrayRegion, borderColors, 4);
  jintArray widths = numberArray(env, &JNIEnv::NewIntArray, &JNIEnv::SetIntArrayRegion, borderWidths, 4);
  if (env->ExceptionCheck()) {
    return nullptr;
  }
  return env->NewObject(type, create, static_cast<jint>(found.text_color), static_cast<jint>(found.fill_color),
                        found.font_size, found.is_bold, found.is_italic, found.is_underlined, found.is_struck_through,
                        found.wraps_text, static_cast<jint>(found.horizontal), static_cast<jint>(found.vertical),
                        colors, widths);
}

JNIEXPORT jbyteArray JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_input(JNIEnv *env, jclass, jlong handle,
                                                                                jint sheet, jint row, jint column) {
  return take(env, ironcalc_workbook_cell_input(workbook(handle), static_cast<uint32_t>(sheet), row, column));
}

JNIEXPORT jboolean JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_setInput(JNIEnv *env, jclass, jlong handle,
                                                                                 jint sheet, jint row, jint column,
                                                                                 jbyteArray input,
                                                                                 jobjectArray failure) {
  std::vector<uint8_t> typed = bytes(env, input);
  IronCalcBytes why = {nullptr, 0};
  bool didSet = ironcalc_workbook_set_input(workbook(handle), static_cast<uint32_t>(sheet), row, column, typed.data(),
                                            typed.size(), &why);
  report(env, failure, why);
  return static_cast<jboolean>(didSet);
}

JNIEXPORT jboolean JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_replaceLastInput(JNIEnv *env, jclass,
                                                                                         jlong handle, jint sheet,
                                                                                         jint row, jint column,
                                                                                         jbyteArray input,
                                                                                         jobjectArray failure) {
  std::vector<uint8_t> typed = bytes(env, input);
  IronCalcBytes why = {nullptr, 0};
  bool didSet = ironcalc_workbook_replace_last_input(workbook(handle), static_cast<uint32_t>(sheet), row, column,
                                                     typed.data(), typed.size(), &why);
  report(env, failure, why);
  return static_cast<jboolean>(didSet);
}

JNIEXPORT jboolean JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_undo(JNIEnv *, jclass, jlong handle) {
  return static_cast<jboolean>(ironcalc_workbook_undo(workbook(handle)));
}

JNIEXPORT jboolean JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_redo(JNIEnv *, jclass, jlong handle) {
  return static_cast<jboolean>(ironcalc_workbook_redo(workbook(handle)));
}

JNIEXPORT jboolean JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_canUndo(JNIEnv *, jclass, jlong handle) {
  return static_cast<jboolean>(ironcalc_workbook_can_undo(workbook(handle)));
}

JNIEXPORT jboolean JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_canRedo(JNIEnv *, jclass, jlong handle) {
  return static_cast<jboolean>(ironcalc_workbook_can_redo(workbook(handle)));
}

JNIEXPORT jbyteArray JNICALL Java_com_margelo_nitro_ironcalc_IronCalcCore_xlsx(JNIEnv *env, jclass, jlong handle,
                                                                               jobjectArray failure) {
  IronCalcBytes why = {nullptr, 0};
  IronCalcBytes xlsx = ironcalc_workbook_xlsx(workbook(handle), &why);
  report(env, failure, why);
  return take(env, xlsx);
}

} // extern "C"
