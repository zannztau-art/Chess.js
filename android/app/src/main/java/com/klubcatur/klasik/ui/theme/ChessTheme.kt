package com.klubcatur.klasik.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

@Immutable
data class ChessPalette(
    val pageBackground: Color,
    val surface: Color,
    val insetSurface: Color,
    val border: Color,
    val borderStrong: Color,
    val textMain: Color,
    val textMuted: Color,
    val accent: Color,
    val accentSoft: Color,
    val accentText: Color,
    val statusOk: Color,
    val statusErr: Color,
    val statusErrSoft: Color,
    val squareLight: Color,
    val squareLightCoord: Color,
    val squareDark: Color,
    val squareDarkCoord: Color,
    val squareSelect: Color,
    val squareLastMove: Color,
    val evalWhite: Color,
    val evalBlack: Color,
    val focusRing: Color
)

val LightChessPalette = ChessPalette(
    pageBackground = Color(0xFFF7F5F0),
    surface = Color(0xFFFDFCF9),
    insetSurface = Color(0xFFEDEAE3),
    border = Color(0xFFD7D1C6),
    borderStrong = Color(0xFF877D6D),
    textMain = Color(0xFF1A1714),
    textMuted = Color(0xFF595249),
    accent = Color(0xFF1F5438),
    accentSoft = Color(0xFFE6EFE9),
    accentText = Color(0xFFFFFFFF),
    statusOk = Color(0xFF166534),
    statusErr = Color(0xFF991B1B),
    statusErrSoft = Color(0xFFFBEAEA),
    squareLight = Color(0xFFE6DAC3),
    squareLightCoord = Color(0xFF4D3522),
    squareDark = Color(0xFF7D5638),
    squareDarkCoord = Color(0xFFFDFCF9),
    squareSelect = Color(0x70B45309),
    squareLastMove = Color(0x471F5438),
    evalWhite = Color(0xFFFDFCF9),
    evalBlack = Color(0xFF24201C),
    focusRing = Color(0xFFB45309)
)

val DarkChessPalette = ChessPalette(
    pageBackground = Color(0xFF151412),
    surface = Color(0xFF1E1C19),
    insetSurface = Color(0xFF272420),
    border = Color(0xFF3E3932),
    borderStrong = Color(0xFF6E6559),
    textMain = Color(0xFFF2EFE9),
    textMuted = Color(0xFFB8B0A3),
    accent = Color(0xFF2F7A53),
    accentSoft = Color(0xFF1D3025),
    accentText = Color(0xFFF7FAF8),
    statusOk = Color(0xFF4ADE80),
    statusErr = Color(0xFFF87171),
    statusErrSoft = Color(0xFF311A1A),
    squareLight = Color(0xFFCBB79A),
    squareLightCoord = Color(0xFF2D1E12),
    squareDark = Color(0xFF68462C),
    squareDarkCoord = Color(0xFFFDFCF9),
    squareSelect = Color(0x6BEAB308),
    squareLastMove = Color(0x5C2F7A53),
    evalWhite = Color(0xFFE8E3DA),
    evalBlack = Color(0xFF0F0E0C),
    focusRing = Color(0xFFEAB308)
)

val LocalChessPalette = staticCompositionLocalOf { LightChessPalette }

private val ClubTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 28.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 17.sp,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = 14.sp,
        lineHeight = 20.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        lineHeight = 16.sp
    )
)

@Composable
fun KlubCaturTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit
) {
    val palette = if (darkTheme) DarkChessPalette else LightChessPalette
    val colorScheme = if (darkTheme) {
        darkColorScheme(
            primary = palette.accent,
            onPrimary = palette.accentText,
            background = palette.pageBackground,
            onBackground = palette.textMain,
            surface = palette.surface,
            onSurface = palette.textMain,
            surfaceVariant = palette.insetSurface,
            onSurfaceVariant = palette.textMuted,
            outline = palette.border,
            error = palette.statusErr
        )
    } else {
        lightColorScheme(
            primary = palette.accent,
            onPrimary = palette.accentText,
            background = palette.pageBackground,
            onBackground = palette.textMain,
            surface = palette.surface,
            onSurface = palette.textMain,
            surfaceVariant = palette.insetSurface,
            onSurfaceVariant = palette.textMuted,
            outline = palette.border,
            error = palette.statusErr
        )
    }

    CompositionLocalProvider(LocalChessPalette provides palette) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = ClubTypography,
            content = content
        )
    }
}
