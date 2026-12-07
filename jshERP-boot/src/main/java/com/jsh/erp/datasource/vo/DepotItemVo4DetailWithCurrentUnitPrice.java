package com.jsh.erp.datasource.vo;

import com.jsh.erp.datasource.entities.DepotItemVo4DetailByTypeAndMId;

import java.math.BigDecimal;

public class DepotItemVo4DetailWithCurrentUnitPrice extends DepotItemVo4DetailByTypeAndMId {

    private BigDecimal currentUnitPrice;

    public BigDecimal getCurrentUnitPrice() {
        return currentUnitPrice;
    }

    public void setCurrentUnitPrice(BigDecimal currentUnitPrice) {
        this.currentUnitPrice = currentUnitPrice;
    }
}
