package com.jsh.erp.config;

import com.baomidou.mybatisplus.core.parser.ISqlParser;
import com.baomidou.mybatisplus.extension.plugins.PaginationInterceptor;
import com.baomidou.mybatisplus.extension.plugins.tenant.TenantHandler;
import com.baomidou.mybatisplus.extension.plugins.tenant.TenantSqlParser;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.lang.reflect.Field;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class TenantConfigTest {

    @SuppressWarnings("unchecked")
    private TenantHandler extractTenantHandler(MockHttpServletRequest request) throws Exception {
        TenantConfig config = new TenantConfig();
        PaginationInterceptor interceptor = config.paginationInterceptor(request);
        Field sqlParserListField = PaginationInterceptor.class.getSuperclass().getDeclaredField("sqlParserList");
        sqlParserListField.setAccessible(true);
        List<ISqlParser> parsers = (List<ISqlParser>) sqlParserListField.get(interceptor);
        assertNotNull(parsers);
        assertEquals(1, parsers.size());
        TenantSqlParser tenantSqlParser = (TenantSqlParser) parsers.get(0);
        return tenantSqlParser.getTenantHandler();
    }

    @Test
    void tenantScopedTablesAreNotFilteredForNormalTenant() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-Access-Token", "abc123_63");
        TenantHandler handler = extractTenantHandler(req);

        assertEquals("tenant_id", handler.getTenantIdColumn());
        assertEquals("63", handler.getTenantId().toString());
        assertFalse(handler.doTableFilter("jsh_depot_head"));
        assertFalse(handler.doTableFilter("jsh_material"));
        assertFalse(handler.doTableFilter("jsh_work_order"));
    }

    @Test
    void exemptTablesAreFilteredForNormalTenant() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-Access-Token", "abc123_63");
        TenantHandler handler = extractTenantHandler(req);

        for (String table : new String[]{
                "jsh_sequence", "jsh_function", "jsh_platform_config", "jsh_tenant",
                "jsh_sys_dict_data", "jsh_sys_dict_type",
                "jsh_work_order_project", "jsh_work_order_material",
                "jsh_option_group", "jsh_option_item"
        }) {
            assertTrue(handler.doTableFilter(table), "Expected exempt table to be filtered: " + table);
        }
    }

    @Test
    void superAdminTokenBypassesTenantFilter() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-Access-Token", "abc123_0");
        TenantHandler handler = extractTenantHandler(req);

        assertNull(handler.getTenantId());
        assertTrue(handler.doTableFilter("jsh_depot_head"));
    }
}
