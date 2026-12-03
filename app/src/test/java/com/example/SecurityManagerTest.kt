package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.security.SecurityManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SecurityManagerTest {

    private lateinit var securityManager: SecurityManager

    @Before
    fun setUp() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        securityManager = SecurityManager(context)
    }

    @Test
    fun testFreeAccessAlwaysActive() {
        assertTrue(securityManager.isSessionActive())
        assertEquals(SecurityManager.Portal.STUDYPARCHAM, securityManager.getSelectedPortal())
        assertEquals("https://pw.studyparcham.in/#home-view", securityManager.getCurrentPortalUrl())
        assertEquals(1, SecurityManager.Portal.values().size)
    }

    @Test
    fun testUrlRestrictionAllowsOnlyStudyParchamAndContentCdn() {
        // Allowed StudyParcham URLs
        assertTrue(securityManager.isUrlAllowed("https://pw.studyparcham.in/#home-view"))
        assertTrue(securityManager.isUrlAllowed("https://pw.studyparcham.in/player?videoId=123"))
        assertTrue(securityManager.isUrlAllowed("https://pw.studyparcham.in/batch/detail/456"))
        assertTrue(securityManager.isUrlAllowed("http://pw.studyparcham.in/login"))

        // Other mirror servers & external/popup domains must be blocked
        assertFalse(securityManager.isUrlAllowed("https://pwthor.live/study"))
        assertFalse(securityManager.isUrlAllowed("https://pwthor.site/"))
        assertFalse(securityManager.isUrlAllowed("https://t.me/somechannel"))
        assertFalse(securityManager.isUrlAllowed("https://google.com"))
        assertFalse(securityManager.isUrlAllowed("https://youtube.com"))
        assertFalse(securityManager.isUrlAllowed("https://malicious-site.com"))
    }
}
