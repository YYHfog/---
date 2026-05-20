var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
const userAuth = require('./middlewares/user-auth')
require(`dotenv`).config()

//前台路由
const wechatRouter = require('./routes/wechat')
const accountRouter = require('./routes/account')
const categoriesRouter = require('./routes/categories')
const billRouter = require('./routes/bills')
const transfersRouter = require('./routes/transfers')
const budgetRouter = require('./routes/budget')
const statisticRouter = require('./routes/statistic')
const savingPlanRouter = require('./routes/savingPlan')

// 后台路由
var adminRouter = require('./routes/admin/user');

var app = express();

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

//前台路由配置
app.use('/wechat',wechatRouter)
app.use('/account', accountRouter)
app.use('/categories', categoriesRouter)
app.use('/bills', billRouter)
app.use('/transfers', transfersRouter)
app.use('/budgets', budgetRouter)
app.use('/statistics', statisticRouter)
app.use('/saving-plans', savingPlanRouter)

//后台路由配置
app.use('/admin/user',adminRouter);

module.exports = app;
